'use strict';
// filmShrink.js — an animated map's film played once and recorded again smaller.
//
// ⚠ H.264 is required, not preferred: there is no hardware VP9 encoder. ⚠ High 5.1: a lower level caps the picture below the
// largest box and MediaRecorder refuses it, so this string is not interchangeable with a shorter one.
const SHRINK_MIME = 'video/mp4;codecs=avc1.640033';
// A frame this long overdue means the decode is stuck rather than slow.
const SHRINK_STALL_MS = 20000;

const _shrinkCan = () => typeof MediaRecorder !== 'undefined' && !!MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(SHRINK_MIME);

// One run: what it holds, let go of by end() on every way out.
class _FilmShrink {
  constructor(file, o, resolve) { Object.assign(this, { file, o, resolve, video: null, url: null, rec: null, stream: null, frame: null, stall: null, over: false, w: 0, h: 0 }); }

  end(result) {
    if (this.over) return;
    this.over = true;
    if (this.rec && this.rec.state !== 'inactive') { try { this.rec.stop(); } catch (_) {} }
    clearTimeout(this.stall);
    const v = this.video;
    if (v) {
      if (this.frame !== null && v.cancelVideoFrameCallback) v.cancelVideoFrameCallback(this.frame);
      v.onerror = v.oncanplay = v.onended = null;
      try { v.pause(); } catch (_) {}
      v.src = '';
      v.remove();
    }
    if (this.stream) this.stream.getTracks().forEach(t => t.stop());
    if (this.url) URL.revokeObjectURL(this.url);
    this.resolve(result);
  }
  keep(why) {
    if (why && !this.over) console.warn('[film shrink] keeping the original file:', why);
    this.end({ file: this.file, srcW: this.w, srcH: this.h, outW: this.w, outH: this.h, converted: false });
  }
  watch() { clearTimeout(this.stall); this.stall = setTimeout(() => this.keep('decode stalled'), SHRINK_STALL_MS); }

  start() {
    if (!_shrinkCan()) { this.keep('no H.264 recorder'); return; }
    this.url = URL.createObjectURL(this.file);
    const v = this.video = document.createElement('video');
    v.muted = true;
    v.loop = false;   // the source has to reach its end for the recording to have one
    v.playsInline = true;
    // ⚠ 'auto', not 'metadata': some WebMs decode no first frame under 'metadata', and a source that never presents one records an empty file.
    v.preload = 'auto';
    v.className = 'map-film-aside unseen';
    document.body.appendChild(v);
    v.onerror = () => this.keep('source would not load');
    v.oncanplay = () => { v.oncanplay = null; this.record(); };
    v.src = this.url;
  }

  record() {
    const v = this.video, long = v.duration;
    this.w = v.videoWidth;
    this.h = v.videoHeight;
    const fit = this.o.fit(this.w, this.h);
    if (!fit.changed) { this.keep(); return; }
    if (!isFinite(long) || long <= 0) { this.keep('source has no duration'); return; }
    if (!v.requestVideoFrameCallback) { this.keep('no requestVideoFrameCallback'); return; }
    if (this.o.onStart) this.o.onStart({ srcW: this.w, srcH: this.h, outW: fit.w, outH: fit.h });
    const cv = _mapCanvas(fit.w, fit.h), c = cv.getContext('2d');
    // 0: a frame is made only when asked for, so the output holds exactly the source frames drawn.
    this.stream = cv.captureStream(0);
    const track = this.stream.getVideoTracks()[0], chunks = [];
    if (!track || !track.requestFrame) { this.keep('canvas stream has no frame control'); return; }
    this.rec = new MediaRecorder(this.stream, { mimeType: SHRINK_MIME, videoBitsPerSecond: this.o.bitrate });
    this.rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    this.rec.onerror = () => this.keep('recorder failed');
    this.rec.onstop = () => this.finish(chunks, fit);
    // ⚠ REALTIME PACING IS WHAT MAKES THE OUTPUT PLAY AT THE RIGHT SPEED: asking for frames faster writes wrong durations, and for a map
    // that loops for ever a wrong duration is a wrong speed.
    v.playbackRate = 1;
    const draw = this.guard(() => {
      this.frame = null;
      if (this.over) return;
      if (this.o.stopped && this.o.stopped()) { this.end({ file: this.file, stopped: true, converted: false }); return; }
      this.watch();
      c.drawImage(v, 0, 0, cv.width, cv.height);
      track.requestFrame();
      if (this.o.onProgress) this.o.onProgress(Math.min(100, v.currentTime / long * 100));
      this.frame = v.requestVideoFrameCallback(draw);
    });
    v.onended = () => this.last();
    this.rec.start();
    this.watch();
    v.play().then(() => { if (!this.over) this.frame = v.requestVideoFrameCallback(draw); }).catch(err => this.keep(err && err.message));
  }
  guard(fn) { return () => { try { fn(); } catch (err) { this.keep(err && err.message); } }; }

  last() {
    clearTimeout(this.stall);
    if (this.frame !== null) { this.video.cancelVideoFrameCallback(this.frame); this.frame = null; }
    if (this.o.onProgress) this.o.onProgress(100);
    // The last frame asked for has to reach the encoder: stop() throws away what is still on its way.
    setTimeout(this.guard(() => { if (this.over) return; if (this.rec.state !== 'inactive') this.rec.stop(); else this.keep('recorder closed early'); }), 150);
  }
  finish(chunks, fit) {
    if (this.over) return;
    const blob = new Blob(chunks, { type: 'video/mp4' });
    if (!blob.size) { this.keep('the recorder wrote nothing'); return; }
    const base = String(this.file.name || 'map').replace(/\.[^.]+$/, '') || 'map';
    this.end({ file: new File([blob], base + '.mp4', { type: 'video/mp4' }), srcW: this.w, srcH: this.h, outW: fit.w, outH: fit.h, converted: true });
  }
}

// ⚠ NEVER REJECTS: on any failure it answers the original file and `converted: false`. o: { fit(w, h) answers { w, h, changed }, bitrate,
// onStart(sizes) once a shrink is certain, onProgress(percent), stopped() }. Answers { file, srcW, srcH, outW, outH, converted } or { stopped }.
kit.film.shrink = (file, o) => new Promise(resolve => { const run = new _FilmShrink(file, o, resolve); run.guard(() => run.start())(); });
