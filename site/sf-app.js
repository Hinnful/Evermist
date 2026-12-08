// sf-app.js - the TV's own fog on the site, at the screen's sharpness. The app's shader and its five theme records
// (app/*.js) run unchanged except for what they read from fog pictures: the mask, its outgoing copy, the three
// blurred copies and each pixel's reveal clock are worked out here from the page's sections into page-sized
// pictures at half the page's sharpness, redrawn only where the screen is and only when a section, the brush
// or Reveal all changes them. Worked out per screen pixel every frame, they cost a laptop's graphics chip its frame.
// Same calls as g10-fog.js, so g10-play.js drives it.
function pageFogApp() {
  var IDS = ['default', 'blood', 'toxic', 'ice', 'fire'];
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The page's head may have made the drawing surface already, while the page downloaded.
  var early = window.FOG_GL && window.FOG_GL[1] ? window.FOG_GL : null;
  var cv = early ? early[0] : document.createElement('canvas'); cv.className = 'pagefog scrolls'; document.body.appendChild(cv);
  var ov = document.createElement('canvas'); ov.className = 'pagefog-ol'; document.body.appendChild(ov);
  var og = ov.getContext('2d');
  // Marks for tools/site-check.js, which reports how long each step of the fog's start takes.
  function mark(n) { if (performance.mark) performance.mark('fog:' + n); }
  mark('script');
  var gl = early ? early[1] : cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false }); window.FOG_GL = [cv, gl];
  mark('context');
  var DERIV = !!gl.getExtension('OES_standard_derivatives');
  var MAXR = 12, LUMPS = 6, BS = .25, PAD = 44, OVER = 0, CH = 0, DPR = 1, DW = 0, DH = 0, SPEED = .5, q = 0;
  function grab(el, i) { return { el: el, open: 0, to: 0, at: 0, r: [0, 0, 0, 0], full: 0, seed: i * 3.17 + 1.3 }; }
  var rooms = [].slice.call(document.querySelectorAll('[data-room]')).map(grab);
  var seeds = [].slice.call(document.querySelectorAll('[data-seed]')).map(function (el, i) { var o = grab(el, 40 + i); o.to = 1; o.done = true; o.isSeed = true; return o; });
  var all = { open: 0, to: 0 }, cur = 'default', out = null, swap = -1, swapC = [0, 0];
  // The brush's clearing, a quarter of the page's sharpness, kept as plain alpha bytes: reading a canvas back stalled
  // a busy page for up to a tenth of a second, and the fog reads it on every pointer move over it.
  var BW = 0, BH = 0, brushA = new Uint8Array(0), brushDirty = true;
  var T0 = performance.now();
  function now() { return (performance.now() - T0) / 1000; }

  // ─── What the app's shader reads from fog pictures, worked out from the sections instead
  var NOISE = `
// The corners are wrapped to small whole numbers and hashed with small multipliers: a phone GPU rounds a big
// product differently in the cell on each side of an edge, and the old hash turned that into square seams.
float sfH(vec2 p){p=mod(p,64.);vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float sfN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sfH(i),sfH(i+vec2(1,0)),f.x),mix(sfH(i+vec2(0,1)),sfH(i+1.),f.x),f.y);}
float sfF(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*sfN(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}
float sfBox(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
`;
  var MASK = 'precision highp float;\n' + NOISE + `
uniform vec4 uSRect[${MAXR}];uniform vec3 uSLump[${MAXR * LUMPS}];uniform vec4 uSRoom[${MAXR}];uniform int uSN;
uniform sampler2D uSBrush;uniform vec2 uSPage;uniform float uSPad;uniform float uSWob;
uniform float uSAll;uniform vec2 uSAllC;uniform float uSAllR;uniform vec2 uSMSize;uniform int uSOut;
// The brush's mask, read through the same wobble a room's edge has, so a brushed edge is not a smooth blob.
float sfBA(vec2 P){ vec2 w=vec2(sfN(P*.021),sfN(P*.021+7.3))*18.-9.; return texture2D(uSBrush,(P+w)/uSPage).a; }
// Its near band, the edge the theme lights: the mask averaged over a ring at each of the rooms' three widths.
// Far from any brushing, five reads say so and the rest are skipped.
float sfRing(vec2 P,float r){ float s=sfBA(P); for(int i=0;i<8;i++){ float a=float(i)*.785398; s+=sfBA(P+vec2(cos(a),sin(a))*r); } return s/9.; }
vec3 sfBrushNear(vec2 P){
  float far=sfBA(P)+sfBA(P+vec2(110.,0.))+sfBA(P-vec2(110.,0.))+sfBA(P+vec2(0.,110.))+sfBA(P-vec2(0.,110.));
  if(far<.01) return vec3(0.);
  return vec3(sfRing(P,19.),sfRing(P,42.),sfRing(P,96.)); }
float sfShared(vec2 P){
  float b=smoothstep(.15,.85,sfBA(P));
  if(uSAll>0.){ float ad=length(P-uSAllC)+(sfF(P*.005)-.5)*160.; float ar=uSAll*uSAllR; b=max(b,smoothstep(ar+40.,ar-40.,ad)); }
  return b; }
// One texel of the page: out 0 = target and outgoing clearness; out 1 and 2 = the three blurred copies of each, and
// in 1's alpha whether a room that is opening reaches here. It reaches a few texels too far: the fog finds the
// exact edge itself, and a blended picture cut at a threshold shows its texels as steps.
void main(){
  vec2 P=gl_FragCoord.xy/uSMSize*uSPage;
  float b=sfShared(P), wob=(sfF(P*.007+3.1)-.5)*uSWob+(sfN(P*.03)-.5)*10.;
  vec3 bn=uSOut>0?max(vec3(b),sfBrushNear(P)):vec3(b);
  float ct=b,cp=b,best=0.; vec3 nt=bn,np=bn;
  for(int i=0;i<${MAXR};i++){ if(i>=uSN) break; vec4 s=uSRoom[i]; if(s.x<.5&&s.z<.5) continue;
    vec4 r=uSRect[i]; vec2 cc=r.xy+r.zw*.5, hb=r.zw*.5+uSPad; float d=sfBox(P-cc,hb,min(140.,min(hb.x,hb.y)));
    for(int k=0;k<${LUMPS};k++){ vec3 l=uSLump[i*${LUMPS}+k]; d=min(d,length(P-l.xy)-l.z); }
    d+=wob;
    float in0=smoothstep(12.,-12.,d); vec3 nb=vec3(smoothstep(19.,-19.,d),smoothstep(42.,-42.,d),smoothstep(96.,-96.,d));
    if(s.x>.5){ ct=max(ct,in0); nt=max(nt,nb); }
    if(s.z>.5){ cp=max(cp,in0); np=max(np,nb); }
    if(s.x>.5&&s.z<.5&&d<110.+uSPage.x/uSMSize.x*3.) best=1.;
  }
  gl_FragColor=uSOut==0?vec4(ct,cp,0.,1.):uSOut==1?vec4(nt,best):vec4(np,1.);
}
`;
  var SITE = NOISE + `
uniform vec4 uSRect[${MAXR}];uniform vec3 uSLump[${MAXR * LUMPS}];uniform vec4 uSRoom[${MAXR}];uniform int uSN;uniform float uSWob;
uniform sampler2D uSMask;uniform sampler2D uSNearT;uniform sampler2D uSNearP;uniform vec2 uSMSize;
uniform vec2 uSPage;uniform float uSNow;uniform float uSDur;uniform float uSPad;uniform float uSCell;uniform vec3 uSSpread;uniform float uSDir;
float sfRankOf(vec2 P,vec2 uv,float w){
  float n=clamp((sfN(P/uSCell+3.7)*.8+.2*sfN(P/uSCell*4.)-.25)/.5,0.,1.), f=clamp((sfN(P/(uSCell*.225)+40.)-.2)/.6,0.,1.);
  if(uTheme==3) return clamp((1.-w)*.9+.1*n,0.,1.);
  if(uTheme==2) return clamp(.6*n+.4*f,0.,1.);
  if(uTheme==1) return clamp((.5*uv.y+.3*sfN(vec2(uv.x*11.,uv.y*2.2+7.))+.1*sfN(vec2(uv.x*31.,uv.y*5.+2.))+.2*n-.15)/.85,0.,1.);
  return n; }
// Per pixel, once, from the mask pictures. Where a room is opening, its clock and rank are worked out here exactly:
// read from the pictures, the line between two rooms opening side by side shows their texels as steps.
// The clearness is read through a smooth cubic over its texels: the themes draw lines from its slope, and a straight
// blend between texels gives a slope that jumps at each one.
vec4 sfMask(vec2 uv){
  vec2 t=uv*uSMSize-.5, f=fract(t), i=t-f, f2=f*f, f3=f2*f;
  vec2 w0=(1.-3.*f+3.*f2-f3)/6., w1=(4.-6.*f2+3.*f3)/6., w2=(1.+3.*f+3.*f2-3.*f3)/6., w3=f3/6.;
  vec2 s0=w0+w1, s1=w2+w3, c0=(i-.5+w1/s0)/uSMSize, c1=(i+1.5+w3/s1)/uSMSize;
  return s0.y*(s0.x*texture2D(uSMask,vec2(c0.x,c0.y))+s1.x*texture2D(uSMask,vec2(c1.x,c0.y)))
       + s1.y*(s0.x*texture2D(uSMask,vec2(c0.x,c1.y))+s1.x*texture2D(uSMask,vec2(c1.x,c1.y))); }
float sfCT,sfCP; vec3 sfNT,sfNP; float sfStart=-1.,sfRank=0.;
void sfPrepare(vec2 muv){
  vec4 A=sfMask(muv), N=texture2D(uSNearT,muv); sfCT=A.r; sfCP=A.g; sfNT=N.rgb; sfNP=texture2D(uSNearP,muv).rgb;
  if(N.a<.01) return;
  vec2 P=muv*uSPage; float wob=(sfF(P*.007+3.1)-.5)*uSWob+(sfN(P*.03)-.5)*10., best=0.;
  for(int i=0;i<${MAXR};i++){ if(i>=uSN) break; vec4 s=uSRoom[i]; if(s.x<.5||s.z>.5) continue;
    vec4 r=uSRect[i]; vec2 cc=r.xy+r.zw*.5, hb=r.zw*.5+uSPad; float d=sfBox(P-cc,hb,min(140.,min(hb.x,hb.y)));
    for(int k=0;k<${LUMPS};k++){ vec3 l=uSLump[i*${LUMPS}+k]; d=min(d,length(P-l.xy)-l.z); }
    d+=wob; float wgt=smoothstep(110.,-12.,d);
    if(wgt>best){ best=wgt; sfStart=s.y; vec2 lo=cc-hb*1.25, sz=hb*2.5; sfRank=sfRankOf(P,clamp((P-lo)/sz,0.,1.),clamp(-d/(min(hb.x,hb.y)*.85),0.,1.)); } }
}
`;
  // The clock of a change in flight: the app's own, read from the room that is opening here.
  var CLOCK = `void fogClock(vec2 muv, vec2 sp, float now) {
  if (sfStart < 0.) { gT = 1.; gS = 1.; return; }
  float kk = clamp((uSNow - sfStart) / uSDur, 0., 1.);
  float ee = 1. - pow(1. - kk, 2.2);
  gT = fogStep(sfRank, ee, sp, 1.);
  gS = smoothstep(sfRank - .25, min(sfRank + .25, 1.), ee);
  gFront *= 1. - smoothstep(.85, 1., kk);
}
`;
  function siteFrag(rec, i, light) {
    var s = (DERIV ? '#extension GL_OES_standard_derivatives : enable\n' : '') + playerFogFrag(rec, i, DERIV);
    s = s.replace('const int uTheme = ' + i + ';', 'const int uTheme = ' + i + ';\n' + SITE);
    s = s.replace(/void fogClock\(vec2 muv, vec2 sp, float now\) \{[\s\S]*?\n\}\n/, CLOCK);
    s = s.replace('vec2 muv = sp * uMaskM - uMaskO;', 'vec2 muv = sp * uMaskM - uMaskO;\n  sfPrepare(muv);');
    s = s.replace(/texture2D\(uMask, m\)\.a/g, '(1. - sfCT)').replace(/texture2D\(uMaskPrev, m\)\.a/g, '(1. - sfCP)');
    s = s.replace(/texture2D\(uNear, m\)\.rgb/g, 'sfNT').replace(/texture2D\(uNearPrev, m\)\.rgb/g, 'sfNP');
    s = s.replace('abs(texture2D(uMask, muv).a - texture2D(uMaskPrev, muv).a)', 'abs(sfCT - sfCP)');
    s = s.replace('texture2D(uDoor, muv).rg', 'vec2(0.)');
    s = s.replace('float aC = texture2D(uMask, muv + w).a, aP = texture2D(uMaskPrev, muv + w).a;',
      'vec2 aM = sfMask(muv + w).rg; float aC = 1. - aM.r, aP = uHasPrev > .5 ? 1. - aM.g : aC;');
    // A pour: the incoming theme inside a circle spreading from the bottle, the outgoing one outside it.
    s = s.replace(/void main\(\) \{/, 'void appMain() {');
    // The first frame's program: no room is opening and nothing is poured yet, so it leaves out the opening room's
    // clock and the pour, draws the same pixels at rest, and builds in about half the time on a weak laptop.
    if (light) return s.replace(/  for\(int i=0;i<\d+;i\+\+\)\{ if\(i>=uSN\) break; vec4 s=uSRoom\[i\]; if\(s\.x<\.5\|\|s\.z>\.5\) continue;[\s\S]*?sfRank=sfRankOf\([^\n]*\n/, '') + '\nvoid main() { appMain(); }\n';
    s += '\nvoid main() { appMain(); if (uSDir != 0.) { vec2 P = (vScreen * uMaskM - uMaskO) * uSPage; float d = length(P - uSSpread.xy) + (sfF(P * .006) - .5) * 200.;'
      + ' float w = smoothstep(uSSpread.z + 50., uSSpread.z - 50., d); gl_FragColor *= uSDir > 0. ? w : 1. - w; } }\n';
    return s;
  }

  // ─── Programs: one per theme, as in the app
  var VERT = 'precision highp float;attribute vec2 a;uniform vec2 uRes;varying vec2 vScreen;void main(){vScreen=vec2((a.x*.5+.5)*uRes.x,(.5-a.y*.5)*uRes.y);gl_Position=vec4(a,0.,1.);}';
  function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  var NAMES = ['uCloud', 'uCloudM', 'uCloudO', 'uCloudA', 'uCloudC', 'uMaskM', 'uMaskO', 'uMaskLim', 'uBase', 'uTint', 'uRim', 'uDoorCol', 'uTintA', 'uCover', 'uFade', 'uHasPrev', 'uNow',
    'uDur', 'uRes', 'uPatM', 'uPatO', 'uTile', 'uTime', 'uCoverDir', 'uSwap', 'uSRect', 'uSLump', 'uSRoom', 'uSN', 'uSWob', 'uSMask', 'uSNearT', 'uSNearP', 'uSMSize', 'uSPage', 'uSNow', 'uSDur', 'uSPad', 'uSCell', 'uSSpread', 'uSDir'];
  var MNAMES = ['uSRect', 'uSLump', 'uSRoom', 'uSN', 'uSBrush', 'uSPage', 'uSPad', 'uSWob', 'uSAll', 'uSAllC', 'uSAllR', 'uSMSize', 'uSOut'];
  function hex(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
  var progs = {}, PAR = gl.getExtension('KHR_parallel_shader_compile');
  IDS.forEach(function (id, i) { var rec = fogThemeRecord(id), cols = deriveFogColors(rec.hex);
    progs[id] = { i: i, rec: rec, p: null, u: null, base: hex(cols.base), tint: hex(cols.tint) }; });
  progs.boot = { i: 0, rec: progs.default.rec, light: true, p: null, u: null, base: progs.default.base, tint: progs.default.tint };
  // Only the light Default compiles before the first frame: a phone takes long over each, and the page waits under
  // its splash meanwhile. The rest start after it, and any query blocks until a compile ends, so none is asked early.
  function start(id) { var P = progs[id]; if (P.p) return P; var p = P.p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, siteFrag(P.rec, P.i, P.light))); gl.linkProgram(p); return P; }
  function prog(id) {
    var P = start(id); if (P.u) return P;
    if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) { console.error(id, gl.getProgramInfoLog(P.p)); gl.getAttachedShaders(P.p).forEach(function (s) { console.error(gl.getShaderInfoLog(s)); }); }
    var u = {}; NAMES.forEach(function (k) { u[k] = gl.getUniformLocation(P.p, k); }); P.u = u; P.a = gl.getAttribLocation(P.p, 'a'); return P;
  }
  // The full programs build after the first frame, one at a time and only in the visitor's pauses, 200 ms after the
  // last input: compiling the four themes at once stuttered a weak laptop for seconds, and a build handed to the
  // driver cannot be stopped, so none starts under a scroll or a stroke. The full Default (a room's opening clock and
  // the pour) goes first. A pour or a room the visitor asks for starts its own build at once and waits for it, up to
  // 1.5 s more where the browser cannot say it is ready.
  var BUILD = ['default', 'blood', 'toxic', 'ice', 'fire'], lastInput = performance.now(), asked = null, held = [];
  ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart', 'scroll'].forEach(function (e) { addEventListener(e, function () { lastInput = performance.now(); }, { passive: true, capture: true }); });
  function ready(id) { var P = start(id), t = performance.now(); return !!P.u || (PAR ? gl.getProgramParameter(P.p, PAR.COMPLETION_STATUS_KHR) : t - (P.t = P.t || t) >= 1500); }
  // A program's first draw makes some drivers finish it (ANGLE on Windows builds a shader variant then), holding that
  // frame for up to a second on a weak laptop; a built program draws once into a 1x1 target first, and what waits on
  // it starts a frame later, so a room's opening clock or a pour never runs through the held frame.
  var frameNo = 0, wt = texture(gl.CLAMP_TO_EDGE), wf = gl.createFramebuffer();
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, wf); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, wt, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  function armed(id) {
    if (!ready(id)) return false;
    var P = prog(id);
    if (!P.w) {
      P.w = frameNo; gl.bindFramebuffer(gl.FRAMEBUFFER, wf); gl.viewport(0, 0, 1, 1); gl.useProgram(P.p);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(P.a); gl.vertexAttribPointer(P.a, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height);
    }
    return frameNo > P.w;
  }
  // A pour draws the outgoing theme's half too, so leaving Default needs its full program as well.
  function canPour(id) { return armed(id) && (cur !== 'default' || armed('default')); }
  function build() {
    for (var k = 0; k < BUILD.length; k++) {
      var P = progs[BUILD[k]]; if (P.w) continue;
      if (!P.p && (document.readyState !== 'complete' || performance.now() - lastInput < 200)) return;
      if (!armed(BUILD[k])) return;
    }
  }
  function warm() {
    frameNo++;
    build();
    if (held.length && armed('default')) { var t = now(); held.forEach(function (o) { o.held = false; o.to = 1; o.at = t; }); held = []; }
    if (asked && canPour(asked.id)) { var a = asked; asked = null; go(a); }
  }
  function go(a) { prog(a.id); if (cur === 'default') prog('default'); pour(a.id, typeof a.from === 'function' ? a.from() : a.from); if (a.began) a.began(true); }
  var quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  function texture(wrap) { var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); return t; }
  var tCloud = texture(gl.REPEAT), tBrush = texture(gl.CLAMP_TO_EDGE);
  // Both programs the first frame needs are handed to the graphics driver here and not asked about until it says
  // they are done: asking early blocks the page until a compile ends, which held a weak laptop for over a second.
  // A browser that cannot say waits for nothing and blocks as before.
  var mp = gl.createProgram(); gl.attachShader(mp, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(mp, sh(gl.FRAGMENT_SHADER, MASK)); gl.linkProgram(mp);
  start('boot'); mark('compiling');
  var mu = null, ma = 0;
  function maskProg() {
    if (mu) return true;
    if (PAR && !gl.getProgramParameter(mp, PAR.COMPLETION_STATUS_KHR)) return false;
    if (!gl.getProgramParameter(mp, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(mp));
    mu = {}; MNAMES.forEach(function (k) { mu[k] = gl.getUniformLocation(mp, k); }); ma = gl.getAttribLocation(mp, 'a'); return true;
  }
  // The mask pictures, a page-sized set at MSC of its pixels, and which of their rows still hold what the page shows.
  var MSC = .5, MW = 0, MH = 0, fresh = new Uint8Array(0), masks = [0, 1, 2].map(function () {
    var t = texture(gl.CLAMP_TO_EDGE), f = gl.createFramebuffer(); return { t: t, f: f }; });
  var MAXT = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  function sizeMasks() {
    var k = Math.min(MSC, MAXT / DW, MAXT / DH); MW = Math.max(1, Math.ceil(DW * k)); MH = Math.max(1, Math.ceil(DH * k));
    masks.forEach(function (m) { gl.bindTexture(gl.TEXTURE_2D, m.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, MW, MH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, m.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, m.t, 0); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); fresh = new Uint8Array(MH);
  }

  // The cloud frame, as fogClouds.js builds frame 0: warped wrapped value noise, denser where thicker. One frame is
  // baked into img/bg/clouds.png; working it out here held a weak laptop's page for a second, so only a page whose
  // file did not load does. The fog waits for either before its first frame.
  var SCALE = 4, TILE = 512, CLOUD_SIZE = 0.3, PATTERN = 1000, clouds = false;
  function cloudUpload(src) {
    gl.bindTexture(gl.TEXTURE_2D, tCloud); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); clouds = true; mark('clouds');
  }
  var cloudImg = new Image(); cloudImg.onload = function () { cloudUpload(cloudImg); }; cloudImg.onerror = cloudsWorkedOut; cloudImg.src = 'img/bg/clouds.png';
  function cloudsWorkedOut() {
    var size = TILE, c = document.createElement('canvas'); c.width = c.height = size;
    var cx = c.getContext('2d'), img = cx.createImageData(size, size), d = img.data;
    var layers = [7, 13, 23, 37, 53].map(function (n, i) { var g = new Float32Array(n * n); for (var k = 0; k < g.length; k++) g[k] = Math.random(); return { g: g, n: n, s: [1, .5, .25, .12, .06][i] }; });
    function wn(L, x, y) { var n = L.n, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      var a = ((x0 % n) + n) % n, b = ((y0 % n) + n) % n, a1 = (a + 1) % n, b1 = (b + 1) % n, g = L.g;
      return (g[b * n + a] * (1 - fx) + g[b * n + a1] * fx) * (1 - fy) + (g[b1 * n + a] * (1 - fx) + g[b1 * n + a1] * fx) * fy; }
    function turb(x, y) { var v = 0, t = 0; for (var i = 0; i < 5; i++) { var L = layers[i]; v += wn(L, x * L.n, y * L.n) * L.s; t += L.s; } return v / t; }
    var R = .06, S = .10;
    for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) {
      var nx = x / size, ny = y / size, w1 = turb(nx + R, ny), w2 = turb(nx + 5.2, ny - R + 1.3), v = turb(nx + w1 * S, ny + w2 * S), i = (y * size + x) * 4, gr = (20 + 110 * v) | 0;
      d[i] = d[i + 1] = d[i + 2] = gr; d[i + 3] = (140 + 115 * v) | 0;
    }
    cx.putImageData(img, 0, 0); cloudUpload(c);
  }
  var PASSES = [
    { scale: 1.0, angle: 0, alpha: 1.0, driftX: 14, driftY: 7, alphaFreq: 0.08, alphaPhase: 0 },
    { scale: 1.73, angle: 0.40, alpha: 0.4, driftX: -9, driftY: 11, alphaFreq: 0.12, alphaPhase: 1.8 },
    { scale: 0.61, angle: -0.29, alpha: 0.3, driftX: 7, driftY: -14, alphaFreq: 0.06, alphaPhase: 3.5 },
  ];
  var DEPTH = { drift: [1, 0.35, 2.4], alpha: [1, 1, 1.6], col: [1, 1.1, 0.7] };
  var off = PASSES.map(function () { return { x: 0, y: 0 }; }), animT = 0;

  // ─── Rooms: a few round bulges per room, fixed by the room, placed round its box
  function lumpsOf(o) {
    if (o.lumps) return o.lumps;
    var s = 0, id = (o.el.id || 'seed') + o.seed; for (var i = 0; i < id.length; i++) s = (s * 31 + id.charCodeAt(i)) >>> 0;
    function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
    var out = []; for (var k = 0; k < LUMPS; k++) out.push({ a: (k / LUMPS + rnd() * .12) * Math.PI * 2, d: .55 + rnd() * .25, r: .22 + rnd() * .16 });
    return (o.lumps = out);
  }
  // A phone's lumps stay small and close, or they fill the fog between its sections.
  function lumpAt(o, l, r) {
    var cx = r[0] + r[2] / 2, cy = r[1] + r[3] / 2, m = Math.min(r[2], r[3]), k = PAD / 46, ph = innerWidth <= 900;
    var sx = ph ? 1.05 : 1.25, sy = ph ? 1.0 : 1.3, rr = Math.min(m * l.r, 260 * k) * (ph ? .5 : 1);
    return [cx + Math.cos(l.a) * (r[2] / 2 + PAD * .4) * l.d * sx, cy + Math.sin(l.a) * (r[3] / 2 + PAD * .4) * l.d * sy, rr + PAD * .8];
  }
  function box(el) { var b = el.getBoundingClientRect(); return [b.left + scrollX, b.top + scrollY, b.width, b.height]; }
  // A room that can open further is measured with everything in it open, so its clearing fits whatever the visitor
  // opens. The opened parts shut with their animation off, or the shutting resizes the page and asks for another measure.
  function measureFull() {
    var html = document.documentElement; html.classList.add('fog-measure', 'fog-still');
    rooms.forEach(function (o) { o.full = o.el.getBoundingClientRect().height; });
    html.classList.remove('fog-measure'); void html.offsetHeight;
    requestAnimationFrame(function () { html.classList.remove('fog-still'); });
  }
  function rectOf(o) { var r = box(o.el); if (o.full > r[3]) r[3] = o.full; return r; }
  function measure() {
    var w = document.documentElement.scrollWidth, h = document.documentElement.scrollHeight;
    if (w !== DW || h !== DH) {
      var oW = BW, oH = BH, old = brushA;
      DW = w; DH = h; BW = Math.ceil(w * BS); BH = Math.ceil(h * BS); brushA = new Uint8Array(BW * BH);
      if (oW) for (var y = 0; y < BH; y++) { var oy = Math.min(oH - 1, Math.floor(y * oH / BH)) * oW; for (var x = 0; x < BW; x++) brushA[y * BW + x] = old[oy + Math.min(oW - 1, Math.floor(x * oW / BW))]; }
      brushDirty = true; sizeMasks();
    }
    measureFull();
    rooms.concat(seeds).forEach(function (o) { o.r = rectOf(o); });
    if (api && api.onMeasure) api.onMeasure();
  }
  function size() {
    // A new size clears the canvas, so the next frame draws whatever is calm.
    var L = levels(); DPR = L[Math.min(q, L.length - 1)]; lastTop = -1;
    PAD = innerWidth <= 900 ? 16 : innerWidth < 1300 ? 34 : 44;
    rooms.concat(seeds).forEach(function (o) { o.lumps = null; });
    OVER = Math.round(innerHeight / 4); CH = innerHeight + OVER * 2;
    cv.width = Math.round(innerWidth * DPR); cv.height = Math.round(CH * DPR);
    cv.style.width = innerWidth + 'px'; cv.style.height = CH + 'px';
    ov.width = innerWidth; ov.height = innerHeight; gl.viewport(0, 0, cv.width, cv.height); measure();
  }
  var api = null, mTimer = 0;
  addEventListener('resize', size);
  new ResizeObserver(function () { clearTimeout(mTimer); mTimer = setTimeout(measure, 120); }).observe(document.body);

  function paint(x, y, r) {
    var X = x * BS, Y = y * BS, R = r * BS;
    // A soft dab laid over what is there: solid to .55 of its radius (1 to .85), then fading out.
    for (var py = Math.max(0, Math.floor(Y - R)); py < Math.min(BH, Math.ceil(Y + R)); py++) for (var px = Math.max(0, Math.floor(X - R)); px < Math.min(BW, Math.ceil(X + R)); px++) {
      var t = Math.hypot(px + .5 - X, py + .5 - Y) / R; if (t >= 1) continue;
      var a = t < .55 ? 1 - .15 * t / .55 : .85 * (1 - (t - .55) / .45), k = py * BW + px, d = brushA[k] / 255;
      brushA[k] = Math.round((a + d * (1 - a)) * 255);
    }
    brushDirty = true;
    // The mask reads the brush up to its widest ring and wobble away, so only that band goes stale.
    var k = MH / DH; fresh.fill(0, Math.max(0, Math.floor((y - r - 240) * k)), Math.min(MH, Math.ceil((y + r + 240) * k)));
  }
  function inBox(r, x, y, p) { return x > r[0] - p && x < r[0] + r[2] + p && y > r[1] - p && y < r[1] + r[3] + p; }
  var checkAt = 0, flagged = [];
  function flag(x, y) { rooms.forEach(function (o) { if (inBox(o.r, x, y, 0)) flagged.push(o); }); }
  // A room the brush clears for the most part opens.
  function check(t) {
    if (t - checkAt < 200 || !flagged.length) return; checkAt = t;
    flagged.splice(0).forEach(function (o) {
      if (o.to) return; var x = Math.floor(o.r[0] * BS), y = Math.floor(o.r[1] * BS), w = Math.max(1, Math.floor(o.r[2] * BS)), h = Math.max(1, Math.floor(o.r[3] * BS));
      var k = 0, c = 0; for (var yy = y; yy < Math.min(BH, y + h); yy += 2) for (var xx = x; xx < Math.min(BW, x + w); xx += 2) { k++; if (brushA[yy * BW + xx] > 110) c++; }
      if (k && c / k > .6) api.reveal(o);
    });
  }
  function clearDist(x, y) {
    var d = 1e9;
    rooms.concat(seeds).forEach(function (o) {
      var r = o.r, dx = Math.max(r[0] - x, 0, x - r[0] - r[2]), dy = Math.max(r[1] - y, 0, y - r[1] - r[3]); d = Math.min(d, Math.hypot(dx, dy) - PAD);
      lumpsOf(o).forEach(function (l) { var p = lumpAt(o, l, r); d = Math.min(d, Math.hypot(x - p[0], y - p[1]) - p[2]); });
    });
    return d;
  }
  function pour(id, from) {
    if (id === cur) return;
    out = swap >= 0 && swap < .5 ? out : cur; cur = id; swap = still ? -1 : 0;
    swapC = from || [scrollX + innerWidth / 2, scrollY + innerHeight / 2];
  }
  function durOf(id) { var d = progs[id].rec.trans.dur; return Math.max(d[0], d[1]) / 1000 * SPEED; }

  api = {
    room: function (id) { for (var i = 0; i < rooms.length; i++) if (rooms[i].el.id === id) return rooms[i]; return null; },
    roomAt: function (x, y) { for (var i = 0; i < rooms.length; i++) if (inBox(rooms[i].r, x, y, 14)) return rooms[i]; return null; },
    fogged: function (o) { return !all.to && !o.to; },
    // Before the full Default is built a room waits for it, so it still opens with its own animation.
    reveal: function (o) {
      if (o.to || o.held) return;
      if (!still && cur === 'default' && !progs.default.w) { o.held = true; held.push(o); start('default'); return; }
      o.to = 1; o.at = now(); if (still) o.done = true;
    },
    fogAt: function (x, y) {
      if (all.open >= 1) return 0;
      var o = rooms.concat(seeds); for (var i = 0; i < o.length; i++) if (o[i].done && inBox(o[i].r, x, y, PAD * .6)) return 0;
      var bx = Math.floor(x * BS), by = Math.floor(y * BS); return bx < 0 || by < 0 || bx >= BW || by >= BH ? 1 : 1 - brushA[by * BW + bx] / 255;
    },
    deepFog: function (x, y) { var reach = (innerWidth <= 900 ? 12 : 20) + 12; return Math.max(0, Math.min(1, (clearDist(x, y) - reach) / 10)); },
    dab: function (x, y, r) { paint(x, y, r); flag(x, y); },
    stroke: function (a, b, r) { var d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(d / (r * .25))); for (var i = 1; i <= k; i++) paint(a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k, r); flag(b[0], b[1]); },
    setHover: function () {},
    isClear: function () { return all.to === 1; },
    revealAll: function () { all.to = 1; all.c = [scrollX + innerWidth / 2, scrollY + innerHeight / 2]; if (still) all.open = 1; },
    hideAll: function () { all.to = all.open = 0; held = []; rooms.forEach(function (o) { o.to = 0; o.done = o.held = false; }); brushA.fill(0); brushDirty = true; fresh.fill(0); },
    // A pour spreads the new theme from `from` (page pixels, or a function read when the pour begins), or from the
    // middle of the screen. began(true) runs as it begins; began(false) when a later pour replaces this one.
    setTheme: function (id, from, began) {
      id = progs[id] ? id : 'default';
      if (asked && asked.began) asked.began(false);
      asked = null; if (id === cur) { if (began) began(true); return; }
      var a = { id: id, from: from, began: began };
      if (canPour(id)) go(a); else asked = a;
    },
    themeReady: function (id) { id = progs[id] ? id : 'default'; return !!progs[id].w && (cur !== 'default' || !!progs.default.w); },
    state: function () { return { all: all.open, theme: cur, rooms: rooms.map(function (o) { return [o.el.id, o.done ? 1 : o.to ? .5 : 0]; }) }; },
  };
  size();

  var rect = new Float32Array(MAXR * 4), lump = new Float32Array(MAXR * LUMPS * 3), room = new Float32Array(MAXR * 4);
  var last = performance.now(), booting = true;
  // A graphics chip that cannot keep up: while frames run long the fog drops a step of sharpness (the page's own, 1,
  // .75, .5, stretched to the screen), and past the last its clouds stand still. It never steps back up in a visit.
  // Long is half again the screen's own frame, so a 30 Hz screen is not taken for a slow chip. A frame of seconds
  // counts too; only the gap of a hidden tab does not.
  var frozen = false, frozenT = 0, judgeAt = 0, prevT = 0, best = 1e9, iv = [], ivAt = 0;
  document.addEventListener('visibilitychange', function () { prevT = 0; });
  function levels() { var top = Math.min(1.25, devicePixelRatio || 1); return [top, 1, .75, .5].filter(function (d, i, a) { return d <= top && a.indexOf(d) === i; }); }
  function judge(t) {
    var d = t - prevT, first = !prevT; prevT = t;
    if (first || document.hidden || t < judgeAt) { iv.length = 0; ivAt = t; return; }
    // A second of frames is judged at once: their middle length, or too few of them to judge at all.
    best = Math.min(best, d); iv.push(d); if (t - ivAt < 1000) return;
    var n = iv.length, m = iv.sort(function (a, b) { return a - b; })[n >> 1]; iv.length = 0; ivAt = t;
    if (n >= 8 && m < Math.max(25, best * 1.5)) return;
    if (q < levels().length - 1) { q++; size(); } else if (!frozen) { frozen = true; frozenT = now(); }
    judgeAt = t + 1500;
  }
  var lastGL = -1e9, lastTop = -1, pRect = new Float32Array(rect.length), pLump = new Float32Array(lump.length), pRoom = new Float32Array(room.length), lastN = -1, lastAll = -1, lastPad = 0, lastW = 0;
  function same(a, b) { for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
  // Only the rows the canvas covers and that a change has made stale are drawn again.
  function drawMasks(top, n) {
    var k = MH / DH, r0 = Math.max(0, Math.floor(top * k) - 2), r1 = Math.min(MH - 1, Math.ceil((top + CH) * k) + 2), a = -1, b = -1;
    for (var y = r0; y <= r1; y++) if (!fresh[y]) { if (a < 0) a = y; b = y; }
    if (a < 0) return;
    gl.useProgram(mp); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(ma); gl.vertexAttribPointer(ma, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tBrush); gl.uniform1i(mu.uSBrush, 1);
    gl.uniform4fv(mu.uSRect, rect); gl.uniform3fv(mu.uSLump, lump); gl.uniform4fv(mu.uSRoom, room); gl.uniform1i(mu.uSN, n);
    gl.uniform2f(mu.uSPage, DW, DH); gl.uniform1f(mu.uSPad, PAD); gl.uniform1f(mu.uSWob, innerWidth <= 900 ? 24 : 40);
    gl.uniform1f(mu.uSAll, all.open); var c0 = all.c || [0, 0]; gl.uniform2f(mu.uSAllC, c0[0], c0[1]); gl.uniform1f(mu.uSAllR, Math.hypot(DW, DH));
    gl.uniform2f(mu.uSMSize, MW, MH);
    gl.viewport(0, 0, MW, MH); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, a, MW, b - a + 1);
    masks.forEach(function (m, i) { gl.bindFramebuffer(gl.FRAMEBUFFER, m.f); gl.uniform1i(mu.uSOut, i); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); });
    gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height);
    fresh.fill(1, a, b + 1);
  }
  function one(id, dir, v) {
    if (id === 'default' && !progs.default.w) id = 'boot';
    var P = prog(id), u = P.u, rec = P.rec, an = rec.anim;
    gl.useProgram(P.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(P.a); gl.vertexAttribPointer(P.a, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tCloud); gl.uniform1i(u.uCloud, 0);
    masks.forEach(function (m, i) { gl.activeTexture(gl.TEXTURE2 + i); gl.bindTexture(gl.TEXTURE_2D, m.t); });
    gl.uniform1i(u.uSMask, 2); gl.uniform1i(u.uSNearT, 3); gl.uniform1i(u.uSNearP, 4); gl.uniform2f(u.uSMSize, MW, MH);
    // The page is the map, one CSS pixel to one map pixel: the clouds and patterns are pinned to it and scroll with it.
    var cx = DW / 2 - v.sx, cy = DH / 2 - v.sy, hw = DW * .125, hh = DH * .125, M = [], O = [], A = [], C = [];
    PASSES.forEach(function (p, i) {
      var d = SCALE * p.scale * TILE * CLOUD_SIZE, ct = Math.cos(p.angle) / d, st = Math.sin(p.angle) / d;
      M.push(ct, st, -st, ct);
      O.push(ct * cx + st * cy + (-hw + off[i].x) / TILE, -st * cx + ct * cy + (-hh + off[i].y) / TILE);
      A.push(Math.min(1, p.alpha * (1 + an.pulse * Math.sin(animT * p.alphaFreq + p.alphaPhase)) * DEPTH.alpha[i]));
      for (var c = 0; c < 3; c++) C.push(rec.passCol[i][c] * DEPTH.col[i]);
    });
    gl.uniform4fv(u.uCloudM, M); gl.uniform2fv(u.uCloudO, O); gl.uniform1fv(u.uCloudA, A); gl.uniform3fv(u.uCloudC, C);
    gl.uniform2f(u.uMaskM, 1 / DW, 1 / DH); gl.uniform2f(u.uMaskO, -v.sx / DW, -v.sy / DH); gl.uniform2f(u.uMaskLim, 1, 1);
    gl.uniform3fv(u.uBase, P.base); gl.uniform3fv(u.uTint, P.tint); gl.uniform3fv(u.uRim, rec.rim); gl.uniform3fv(u.uDoorCol, rec.doorLight);
    gl.uniform1f(u.uTintA, rec.tint); gl.uniform1f(u.uCover, 0); gl.uniform1f(u.uCoverDir, 0); gl.uniform1f(u.uFade, 1); gl.uniform1f(u.uSwap, -1);
    gl.uniform1f(u.uHasPrev, v.flight ? 1 : 0); gl.uniform1f(u.uNow, 0); gl.uniform2f(u.uDur, rec.trans.dur[0], rec.trans.dur[1]);
    gl.uniform2f(u.uRes, innerWidth, CH); gl.uniform2f(u.uPatM, 1 / PATTERN, 1 / PATTERN); gl.uniform2f(u.uPatO, -v.sx / PATTERN, -v.sy / PATTERN);
    gl.uniform1f(u.uTile, SCALE * TILE * CLOUD_SIZE); gl.uniform1f(u.uTime, still ? 3 : frozen ? frozenT : v.t);
    gl.uniform4fv(u.uSRect, rect); gl.uniform3fv(u.uSLump, lump); gl.uniform4fv(u.uSRoom, room); gl.uniform1i(u.uSN, v.n); gl.uniform1f(u.uSWob, innerWidth <= 900 ? 24 : 40);
    gl.uniform2f(u.uSPage, DW, DH); gl.uniform1f(u.uSNow, v.t); gl.uniform1f(u.uSDur, durOf(cur)); gl.uniform1f(u.uSPad, PAD); gl.uniform1f(u.uSCell, Math.max(60, innerHeight / 5));
    gl.uniform3f(u.uSSpread, swapC[0], swapC[1], Math.max(0, swap) * Math.hypot(innerWidth, innerHeight) * 1.2); gl.uniform1f(u.uSDir, dir);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function frame(t) {
    if (!clouds || (booting && (!maskProg() || !(PAR ? ready('boot') : true)))) { requestAnimationFrame(frame); return; }
    if (booting) { prog('boot'); mark('programs'); }
    if (booting) judgeAt = t + 2000; else judge(t);
    var dt = Math.min(.1, (t - last) / 1000); last = t; var s = now();
    check(t);
    // A room's change runs the theme's own time; Reveal all spreads over two seconds; a pour over two and a half.
    var flight = false;
    rooms.forEach(function (o) { if (o.to && !o.done) { if (s - o.at > durOf(cur) + .15) o.done = true; else flight = true; } });
    if (all.open !== all.to) all.open = all.to ? Math.min(1, all.open + dt / 2) : 0;
    if (swap >= 0) { swap += dt / 2.5; if (swap >= 1) { swap = -1; out = null; } }
    var rec = progs[cur].rec, an = rec.anim, cdt = frozen ? 0 : dt; animT += cdt * an.speed;
    PASSES.forEach(function (p, i) {
      var dx = rec.rise ? p.driftX * .25 : p.driftX, dy = rec.rise ? -(Math.abs(p.driftY) + 10) : p.driftY;
      off[i].x = (((off[i].x + dx * DEPTH.drift[i] * an.drift * cdt * an.speed) % TILE) + TILE) % TILE;
      off[i].y = (((off[i].y + dy * DEPTH.drift[i] * an.drift * cdt * an.speed) % TILE) + TILE) % TILE;
    });
    // Every box is read from the page each frame, so a room that moves carries its clearing along.
    var top = Math.max(0, Math.min(scrollY - OVER, DH - CH)), list = seeds.concat(rooms), n = Math.min(MAXR, list.length);
    for (var i = 0; i < n; i++) {
      var o = list[i]; o.r = rectOf(o); rect.set(o.r, i * 4); room.set([o.to ? 1 : 0, o.at, o.done ? 1 : 0, o.seed], i * 4);
      var ls = lumpsOf(o); for (var k = 0; k < LUMPS; k++) lump.set(lumpAt(o, ls[k], o.r), (i * LUMPS + k) * 3);
    }
    cv.style.transform = 'translate(' + scrollX + 'px,' + top + 'px)';
    var changed = n !== lastN || all.open !== lastAll || PAD !== lastPad || innerWidth !== lastW || !same(rect, pRect) || !same(lump, pLump) || !same(room, pRoom);
    var brushed = brushDirty;
    if (brushDirty) { gl.bindTexture(gl.TEXTURE_2D, tBrush); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.ALPHA, BW, BH, 0, gl.ALPHA, gl.UNSIGNED_BYTE, brushA); brushDirty = false; }
    if (changed) { fresh.fill(0); pRect.set(rect); pLump.set(lump); pRoom.set(room); lastN = n; lastAll = all.open; lastPad = PAD; lastW = innerWidth; }
    // While nothing but the clouds' drift changes, the fog is drawn 30 times a second: the drift is slow enough that
    // more frames do not show, and a laptop's graphics chip gets half its time back (more on a 120 Hz screen). A
    // scroll, a room opening, Reveal all, the brush and a pour draw every frame. A frame not drawn keeps the last one.
    var calm = !booting && !flight && !changed && !brushed && swap < 0 && all.open === all.to && top === lastTop;
    if (!calm || (!frozen && t - lastGL >= 28)) {
      lastGL = t; lastTop = top;
      drawMasks(top, n);
      var v = { sx: scrollX, sy: top, t: s, n: n, flight: flight };
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (swap >= 0 && out) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); one(out, -1, v); one(cur, 1, v); gl.disable(gl.BLEND); }
      else one(cur, 0, v);
    }
    og.clearRect(0, 0, innerWidth, innerHeight);
    var any = api.onOverlay ? api.onOverlay(og, t) : false;
    ov.style.visibility = any ? '' : 'hidden';
    if (booting) { booting = false; document.documentElement.classList.remove('fog-boot'); mark('first-frame'); } else warm();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return api;
}
