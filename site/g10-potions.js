// g10-potions.js - the four potions, one drawing each, alive: a flask that burns and bubbles, thick blood that beats,
// a crystal vial that frosts and breathes cold, a gourd of poison that fumes. potionSVG(kind) returns the markup with
// its own ids, so the same potion can sit on the page, on the shelf and in the message at once.
var potionSVG = (function () {
  var n = 0, INK = '#b9cdf0';
  var css = document.createElement('style');
  css.textContent = [
    '.pt *{transform-box:fill-box}',
    '@keyframes pt-flick{0%,100%{transform:scale(1,1) skewX(0)}25%{transform:scale(.9,1.12) skewX(4deg)}50%{transform:scale(1.06,.9) skewX(-3deg)}75%{transform:scale(.95,1.06) skewX(2deg)}}',
    '.pt .fl{transform-origin:50% 100%;animation:pt-flick 1.1s ease-in-out infinite}.pt .fl.b{animation-duration:.8s;animation-delay:-.3s}.pt .fl.c{animation-duration:1.4s;animation-delay:-.7s}',
    '@keyframes pt-ember{0%{transform:translate(0,0);opacity:0}15%{opacity:1}100%{transform:translate(var(--dx),-30px);opacity:0}}',
    '.pt .em{animation:pt-ember 2.2s ease-out infinite}',
    '@keyframes pt-bub{0%{transform:translateY(0) scale(.6);opacity:0}20%{opacity:.9}90%{opacity:.8}100%{transform:translateY(var(--up,-20px)) scale(1);opacity:0}}',
    '.pt .bu{animation:pt-bub 1.8s ease-in infinite}',
    '@keyframes pt-beat{0%,40%,100%{transform:scale(1)}10%{transform:scale(1.045)}22%{transform:scale(.99)}30%{transform:scale(1.03)}}',
    '.pt .beat{transform-origin:50% 100%;animation:pt-beat 1.6s ease-in-out infinite}',
    '@keyframes pt-glow{0%,40%,100%{opacity:.25}10%,30%{opacity:.7}}',
    '.pt .bglow{animation:pt-glow 1.6s ease-in-out infinite}',
    '@keyframes pt-drip{0%{transform:scaleY(.2);opacity:0}15%{opacity:1}80%{transform:scaleY(1);opacity:1}100%{transform:scaleY(1.05);opacity:0}}',
    '.pt .dr{transform-origin:50% 0;animation:pt-drip 4.5s ease-in infinite}',
    '@keyframes pt-slosh{50%{transform:translateY(1.2px) skewY(-1.5deg)}}',
    '.pt .sl{animation:pt-slosh 3.6s ease-in-out infinite}.pt .sl.slow{animation-duration:6s}',
    '@keyframes pt-fume{0%{transform:translate(0,4px) scale(.6);opacity:0}30%{opacity:.75}100%{transform:translate(var(--dx),-26px) scale(1.4);opacity:0}}',
    '.pt .fu{animation:pt-fume 3.2s ease-out infinite}',
    '@keyframes pt-cold{0%{transform:translate(0,0) scale(.7);opacity:0}30%{opacity:.55}100%{transform:translate(var(--dx),18px) scale(1.3);opacity:0}}',
    '.pt .co{animation:pt-cold 3.4s ease-out infinite}',
    '@keyframes pt-twinkle{0%,70%,100%{opacity:0;transform:scale(.4)}80%{opacity:1;transform:scale(1)}}',
    '.pt .tw{transform-origin:50% 50%;animation:pt-twinkle 3s ease-in-out infinite}',
    '@media (prefers-reduced-motion:reduce){.pt *{animation:none!important}}'
  ].join('\n');
  document.head.appendChild(css);

  function halo(u, col, cy) { return '<radialGradient id="' + u + 'o"><stop offset="0" stop-color="' + col + '" stop-opacity=".45"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></radialGradient>'; }
  function haloUse(u, cy) { return '<ellipse cx="32" cy="' + cy + '" rx="34" ry="34" fill="url(#' + u + 'o)"/>'; }
  function fire(u) {
    var body = 'M27 34V40C16 43 9 52 9 63C9 77 19 88 32 88C45 88 55 77 55 63C55 52 48 43 37 40V34Z';
    return '<defs><radialGradient id="' + u + 'g" cx=".5" cy=".7" r=".6"><stop offset="0" stop-color="#ffe08a"/><stop offset=".45" stop-color="#ff8a2a"/><stop offset="1" stop-color="#9a2a0c"/></radialGradient>'
      + '<linearGradient id="' + u + 'f" x1="0" x2="0" y1="1" y2="0"><stop offset="0" stop-color="#ffcf5a"/><stop offset=".5" stop-color="#ff7a1e"/><stop offset="1" stop-color="#d8321a" stop-opacity="0"/></linearGradient>'
      + '<clipPath id="' + u + 'c"><path d="' + body + '"/></clipPath>' + halo(u, '#ff7a1e') + '</defs>' + haloUse(u, 64)
      + '<path d="' + body + '" fill="#160b10"/>'
      + '<g clip-path="url(#' + u + 'c)"><rect x="0" y="52" width="64" height="44" fill="url(#' + u + 'g)"/>'
      + '<path class="sl" d="M6 53Q19 48 32 53T58 53V58H6Z" fill="#ffd27a" opacity=".55"/>'
      + '<circle class="bu" cx="24" cy="80" r="2" fill="#ffe7a8" style="--up:-26px;animation-delay:-.2s"/><circle class="bu" cx="36" cy="82" r="1.6" fill="#ffe7a8" style="--up:-28px;animation-delay:-.9s"/><circle class="bu" cx="42" cy="76" r="1.3" fill="#ffe7a8" style="--up:-20px;animation-delay:-1.4s"/></g>'
      + '<path d="' + body + '" fill="none" stroke="' + INK + '" stroke-width="1.4" stroke-linejoin="round"/>'
      + '<path d="M15 58Q14 70 19 78" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".3"/>'
      + '<rect x="25.5" y="31" width="13" height="4" rx="1.5" fill="#3a2a2a" stroke="' + INK + '" stroke-width="1"/>'
      + '<path class="fl" d="M24 32C22 24 27 20 26 13C30 17 31 10 32 4C34 11 39 15 38 22C41 20 41 26 40 32Z" fill="url(#' + u + 'f)"/>'
      + '<path class="fl b" d="M27 32C26 26 30 23 30 17C33 21 36 24 35 32Z" fill="#ffd35a" opacity=".9"/>'
      + '<path class="fl c" d="M30 32C29.5 28 31.5 26 32 23C33.5 26 34.5 28 34 32Z" fill="#fff4c4"/>'
      + '<circle class="em" cx="29" cy="20" r="1.1" fill="#ffb347" style="--dx:-6px"/><circle class="em" cx="35" cy="18" r=".9" fill="#ffd27a" style="--dx:5px;animation-delay:-.8s"/><circle class="em" cx="32" cy="22" r="1" fill="#ff8a2a" style="--dx:-2px;animation-delay:-1.5s"/>';
  }
  function blood(u) {
    var body = 'M27 16V26C27 34 11 48 11 65C11 80 20 90 32 90C44 90 53 80 53 65C53 48 37 34 37 26V16Z';
    return '<defs><linearGradient id="' + u + 'g" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#d4202e"/><stop offset=".6" stop-color="#7a0612"/><stop offset="1" stop-color="#3a0208"/></linearGradient>'
      + '<clipPath id="' + u + 'c"><path d="' + body + '"/></clipPath>' + halo(u, '#ff3040') + '</defs>'
      + '<g class="bglow">' + haloUse(u, 66) + '</g>'
      + '<path d="' + body + '" fill="#12060a"/>'
      + '<g clip-path="url(#' + u + 'c)"><g class="beat"><rect x="0" y="50" width="64" height="46" fill="url(#' + u + 'g)"/>'
      // Thick: the surface climbs the glass at both walls and moves slowly.
      + '<path class="sl slow" d="M8 44Q14 51 22 51.5Q32 52.5 42 51.5Q50 51 56 44V56H8Z" fill="#c8182a"/>'
      + '<path d="M14 52Q22 53.5 32 53.5T50 52" stroke="#ff5a64" stroke-width="1.2" fill="none" opacity=".6"/>'
      + '<path class="dr" d="M19 40Q21 40 21 43V52H17V43Q17 40 19 40Z" fill="#9a0c18"/>'
      + '<path class="dr" d="M45 40Q47 40 47 43V52H43V43Q43 40 45 40Z" fill="#9a0c18" style="animation-delay:-2.2s"/>'
      + '<ellipse cx="40" cy="70" rx="5" ry="9" fill="#ff6a70" opacity=".16"/></g></g>'
      + '<path d="' + body + '" fill="none" stroke="' + INK + '" stroke-width="1.4" stroke-linejoin="round"/>'
      + '<path d="M17 60Q15 72 19 80" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".22"/>'
      + '<path d="M24 8H40L38.5 17H25.5Z" fill="#2c3e57" stroke="' + INK + '" stroke-width="1.2" stroke-linejoin="round"/><rect x="25" y="16" width="14" height="3.2" rx="1.2" fill="#55667f" stroke="' + INK + '" stroke-width=".8"/>';
  }
  function ice(u) {
    var body = '32,22 50,33 50,74 32,90 14,74 14,33';
    return '<defs><linearGradient id="' + u + 'g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#d8ecff"/><stop offset=".5" stop-color="#7fb4ff"/><stop offset="1" stop-color="#2e5aa8"/></linearGradient>'
      + '<clipPath id="' + u + 'c"><polygon points="' + body + '"/></clipPath>' + halo(u, '#8fc2ff') + '</defs>' + haloUse(u, 60)
      + '<polygon points="' + body + '" fill="#0b1630"/>'
      + '<g clip-path="url(#' + u + 'c)"><rect x="0" y="48" width="64" height="48" fill="url(#' + u + 'g)" opacity=".92"/>'
      + '<path class="sl slow" d="M10 49Q21 46 32 49T54 49V53H10Z" fill="#e8f4ff" opacity=".55"/>'
      + '<path d="M12 90L16 80L19 86L23 77L27 85L31 76L35 85L39 78L42 86L46 79L52 90Z" fill="#f2f8ff" opacity=".9"/>'
      + '<polygon points="32,22 50,33 32,44" fill="#fff" opacity=".08"/><polygon points="14,33 32,44 32,90 14,74" fill="#000" opacity=".18"/></g>'
      + '<polygon points="' + body + '" fill="none" stroke="' + INK + '" stroke-width="1.4" stroke-linejoin="round"/>'
      + '<path d="M14 33L32 44L50 33M32 44V90" fill="none" stroke="' + INK + '" stroke-width=".9" opacity=".65"/>'
      + '<path d="M15 34L18 38L20 34.5L23 39L25 36" fill="none" stroke="#f2f8ff" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<path d="M25 11H39L41 22H23Z" fill="#8f9bb3" stroke="#d7deeb" stroke-width="1.1" stroke-linejoin="round"/><rect x="22" y="20" width="20" height="4" rx="1.5" fill="#b9c3d6" stroke="#f2f8ff" stroke-width=".8"/><rect x="28" y="7" width="8" height="5" rx="1" fill="#b9c3d6" stroke="#d7deeb" stroke-width=".8"/>'
      + '<ellipse class="co" cx="22" cy="26" rx="5" ry="2.4" fill="#e8f4ff" style="--dx:-5px"/><ellipse class="co" cx="42" cy="26" rx="5" ry="2.4" fill="#e8f4ff" style="--dx:5px;animation-delay:-1.6s"/>'
      + '<path class="tw" d="M44 52l1-3 1 3 3 1-3 1-1 3-1-3-3-1z" fill="#fff"/><path class="tw" d="M19 64l.8-2.4.8 2.4 2.4.8-2.4.8-.8 2.4-.8-2.4-2.4-.8z" fill="#fff" style="animation-delay:-1.4s"/>';
  }
  function toxic(u) {
    var body = 'M28 18V27C21 29 19 34 19 39C19 44 22 47 25 49C15 52 10 60 10 69C10 81 20 90 32 90C44 90 54 81 54 69C54 60 49 52 39 49C42 47 45 44 45 39C45 34 43 29 36 27V18Z';
    return '<defs><radialGradient id="' + u + 'g" cx=".5" cy=".7" r=".7"><stop offset="0" stop-color="#b8ff6a"/><stop offset=".5" stop-color="#4fc22a"/><stop offset="1" stop-color="#1e5a10"/></radialGradient>'
      + '<clipPath id="' + u + 'c"><path d="' + body + '"/></clipPath>' + halo(u, '#6fd13a') + '</defs>' + haloUse(u, 64)
      + '<path d="' + body + '" fill="#0b1a0e"/>'
      + '<g clip-path="url(#' + u + 'c)"><rect x="0" y="36" width="64" height="60" fill="url(#' + u + 'g)"/>'
      + '<path class="sl" d="M14 37Q23 33 32 37T50 37V41H14Z" fill="#d6ffab" opacity=".55"/>'
      + '<circle class="bu" cx="26" cy="80" r="2.4" fill="#d6ffab" style="--up:-40px"/><circle class="bu" cx="38" cy="84" r="1.8" fill="#d6ffab" style="--up:-44px;animation-delay:-.7s"/><circle class="bu" cx="32" cy="72" r="1.5" fill="#d6ffab" style="--up:-32px;animation-delay:-1.2s"/><circle class="bu" cx="42" cy="70" r="1.2" fill="#d6ffab" style="--up:-30px;animation-delay:-.4s"/></g>'
      + '<path d="' + body + '" fill="none" stroke="' + INK + '" stroke-width="1.4" stroke-linejoin="round"/>'
      + '<path d="M16 64Q15 74 19 80" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".28"/>'
      + '<rect x="24" y="60" width="16" height="13" rx="2" fill="#e8dcc0" stroke="#b9a37a" stroke-width=".8"/><path d="M32 62.5C34.5 66 35.5 67.5 35.5 69A3.5 3.5 0 0 1 28.5 69C28.5 67.5 29.5 66 32 62.5Z" fill="#2f6e14"/>'
      + '<rect x="26" y="11" width="12" height="9" rx="2" fill="#a8794a" stroke="#6b4a2a" stroke-width="1.1"/>'
      + '<circle class="fu" cx="30" cy="9" r="4" fill="#8be04f" opacity=".6" style="--dx:-7px"/><circle class="fu" cx="34" cy="8" r="3.4" fill="#a6f06a" opacity=".6" style="--dx:6px;animation-delay:-1.1s"/><circle class="fu" cx="32" cy="9" r="3" fill="#6fd13a" opacity=".6" style="--dx:1px;animation-delay:-2.1s"/>';
  }
  var DRAW = { fire: fire, blood: blood, ice: ice, toxic: toxic };
  return function (kind) { var u = 'pt' + (n++); return '<svg class="pt pt-' + kind + '" viewBox="0 0 64 96" aria-hidden="true" overflow="visible">' + DRAW[kind](u) + '</svg>'; };
})();
