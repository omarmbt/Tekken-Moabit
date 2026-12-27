// Merkt sich die letzten Sekunden des Kampfs, spielt das K.o. in Zeitlupe ab und nimmt es auf Wunsch als Video auf.
const KEEP = 400;
export class Replay {
  constructor() { this.clear(); }
  clear() { this.buf = []; this.ko = -1; this.n = 0; this.clip = null; }
  add(s) { this.buf.push(structuredClone(s)); this.n++; if (this.buf.length > KEEP) this.buf.shift(); if (s.events.some(e => e.type === 'hit' && e.ko)) this.ko = this.n - 1; }
  // Ausschnitt rund um das letzte K.o. festhalten
  cut() { const first = this.n - this.buf.length, k = this.ko - first; this.clip = this.ko < 0 || k < 20 || this.n - this.ko > 260 ? null : { frames: this.buf.slice(Math.max(0, k - 130), k + 95), ko: Math.min(k, 130) }; return this.clip; }
  start() { this.t = 0; this.at = 0; }
  // Einen Bildtakt weiter. Liefert { s, prev, alpha, speed, events } oder null am Ende.
  next(dt) {
    const C = this.clip, near = this.t - C.ko, speed = near > -10 && near < 26 ? .28 : near > -50 ? .62 : .9; this.t += dt * 60 * speed; const i = Math.floor(this.t); if (i >= C.frames.length - 1) return null;
    const events = []; while (this.at <= i) events.push(...C.frames[this.at++].events); return { s: C.frames[i + 1], prev: C.frames[i].f, alpha: this.t - i, speed, events };
  }
}

const TYPES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
export const canRecord = () => !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream && TYPES.some(t => MediaRecorder.isTypeSupported(t)));
export function record(canvas, audio) { // liefert stop() -> Datei
  const type = TYPES.find(t => MediaRecorder.isTypeSupported(t)), stream = canvas.captureStream(30); audio?.getAudioTracks().forEach(t => stream.addTrack(t));
  const r = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6e6 }), parts = []; r.ondataavailable = e => { if (e.data.size) parts.push(e.data); }; r.start(500);
  return () => new Promise(ok => { r.onstop = () => { stream.getVideoTracks().forEach(t => t.stop()); const base = type.split(';')[0]; ok(parts.length ? new File(parts, 'tekken-moabit-ko.' + (base === 'video/mp4' ? 'mp4' : 'webm'), { type: base }) : null); }; r.stop(); });
}
export async function shareFile(file) { // Teilen-Menü des Handys, sonst Herunterladen
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Tekken-Moabit' }); return 'geteilt'; } catch (e) { if (e.name === 'AbortError') return ''; } }
  const a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); return 'gespeichert';
}
