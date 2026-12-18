/**
 * sfx.js — Процедурные звуковые эффекты на Web Audio API
 * Конфигурация звуков загружается из assets/sounds/*.json
 */

let sfxData = {};
let loaded = false;

/**
 * Загружает все звуковые конфиги из JSON-файлов
 * @param {string} base - базовый путь (например, './assets/sounds/')
 * @returns {Promise<void>}
 */
async function loadSFX(base = './assets/sounds/') {
  const soundFiles = ['swing', 'hit', 'block', 'jump', 'cast', 'hurt', 'pick', 'ko', 'win'];
  const promises = soundFiles.map(async (name) => {
    try {
      const resp = await fetch(`${base}${name}.json`);
      if (resp.ok) {
        sfxData[name] = await resp.json();
      }
    } catch (_) {
      sfxData[name] = null;
    }
  });
  await Promise.all(promises);
  loaded = true;
}

/**
 * Получить конфиг звука по имени
 * @param {string} name
 * @returns {Object|null}
 */
function getSFX(name) {
  return sfxData[name] || null;
}

/**
 * Проверить, загружены ли звуки
 * @returns {boolean}
 */
function isLoaded() {
  return loaded;
}

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.sfxOn = true;
    this.enabled = false;
  }

  init() {
    if (this.enabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.55;
      this.masterGain.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.8;
      this.sfxGain.connect(this.masterGain);
      this.enabled = true;
    } catch (_) {
      this.enabled = false;
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  beep({ f = 440, f2 = null, d = 0.12, w = 'square', v = 0.3, delay = 0, dest = null } = {}) {
    if (!this.ctx || !this.sfxOn) return;
    this.resume();
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = w;
    osc.frequency.setValueAtTime(Math.max(20, f), t0);
    if (f2) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + d);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(v, t0 + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + d);
    osc.connect(gain);
    gain.connect(dest || this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + d + 0.03);
  }

  noise({ d = 0.15, v = 0.25, fq = 900, filter = 'lowpass', delay = 0, dest = null } = {}) {
    if (!this.ctx || !this.sfxOn) return;
    this.resume();
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * d));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = filter;
    flt.frequency.value = fq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(v, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + d);
    src.connect(flt);
    flt.connect(gain);
    gain.connect(dest || this.sfxGain);
    src.start(t0);
    src.stop(t0 + d + 0.02);
  }

  play(name, vol = 1.0) {
    const cfg = getSFX(name);
    if (!cfg || !this.enabled) return;
    this.resume();
    for (const note of cfg.notes) {
      if (note.type === 'beep') {
        this.beep({
          f: note.f || 440,
          f2: note.f2 || null,
          d: note.d * vol,
          w: note.w || 'square',
          v: note.v * vol,
          delay: note.delay || 0
        });
      } else if (note.type === 'noise') {
        this.noise({
          d: note.d * vol,
          v: note.v * vol,
          fq: note.fq || 900,
          filter: note.filter || 'lowpass',
          delay: note.delay || 0
        });
      }
    }
  }

  swing() { this.play('swing'); }
  hit() { this.play('hit'); }
  block() { this.play('block'); }
  jump() { this.play('jump'); }
  cast() { this.play('cast'); }
  hurt() { this.play('hurt'); }
  pick() { this.play('pick'); }
  ko() { this.play('ko'); }
  win() { this.play('win'); }

  toggleSfx() {
    this.sfxOn = !this.sfxOn;
    return this.sfxOn;
  }

  getSfxOn() { return this.sfxOn; }
}

export const sound = new SoundEngine();
export { loadSFX, getSFX, isLoaded, sfxData };
