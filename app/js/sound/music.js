/**
 * music.js — Фоновая музыка через встроенный секвенсор
 * Паттерны мелодий загружаются из assets/music/*.json
 */

const FIGHT_TRACKS = ['fight-hardrock', 'fight-spanish', 'fight-fingerstyle'];

let musicPatterns = {};
let loaded = false;

/**
 * Загружает все музыкальные паттерны из JSON-файлов
 * @param {string} base - базовый путь (например, './assets/music/')
 * @returns {Promise<void>}
 */
async function loadMusic(base = './assets/music/') {
  const allTracks = ['menu', ...FIGHT_TRACKS];
  const promises = allTracks.map(async (name) => {
    try {
      const resp = await fetch(`${base}${name}.json`);
      if (resp.ok) {
        const data = await resp.json();
        // id из файла должен совпадать с именем
        const id = data.id || name;
        musicPatterns[id] = data;
      }
    } catch (_) {
      musicPatterns[name] = null;
    }
  });
  await Promise.all(promises);
  loaded = true;
}

/**
 * Получить паттерн музыки по имени
 * @param {string} name
 * @returns {Object|null}
 */
function getPattern(name) {
  return musicPatterns[name] || null;
}

/**
 * Получить список fight-треков
 * @returns {string[]}
 */
function getFightTracks() {
  return [...FIGHT_TRACKS];
}

/**
 * Проверить, загружены ли паттерны
 * @returns {boolean}
 */
function isLoaded() {
  return loaded;
}

class MusicPlayer {
  constructor(sfxEngine) {
    this.sfx = sfxEngine;
    this.ctx = null;
    this.masterGain = null;
    this.musGain = null;
    this.srcNode = null;
    this.seq = null;
    this.seqStep = 0;
    this.seqNext = 0;
    this.pat = null;
    this.musOn = true;
    this.enabled = false;
    this.lastFightIdx = -1;
  }

  init(sfxEngine) {
    if (this.enabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = sfxEngine.ctx || new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.55;
      this.masterGain.connect(this.ctx.destination);
      this.musGain = this.ctx.createGain();
      this.musGain.gain.value = 0.5;
      this.musGain.connect(this.masterGain);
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

  startMusic(kind) {
    if (!this.enabled) return;
    this.stopMusic();
    this.resume();

    // Сначала пробуем буферизированные треки (из файлов)
    if (kind === 'fight') {
      const avail = FIGHT_TRACKS.filter(n => this.buffers && this.buffers[n]);
      if (avail.length > 0) {
        this.playBuffer(avail[Math.floor(Math.random() * avail.length)]);
        return;
      }
    } else if (this.buffers && this.buffers.menu) {
      this.playBuffer('menu');
      return;
    }

    // Иначе — встроенный секвенсор
    const name = kind === 'menu' ? 'menu' : FIGHT_TRACKS[Math.floor(Math.random() * FIGHT_TRACKS.length)];
    const pat = getPattern(name);
    if (!pat) return;
    this.pat = pat;
    this.seqStep = 0;
    this.seqNext = this.ctx.currentTime + 0.06;
    this.seq = setInterval(() => this.tickSeq(), 70);
  }

  playBuffer(name) {
    if (!this.ctx || !this.buffers || !this.buffers[name]) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers[name];
    src.loop = true;
    src.connect(this.musGain);
    src.start();
    this.srcNode = src;
  }

  stopMusic() {
    if (this.srcNode) {
      try { this.srcNode.stop(); } catch (_) {}
      this.srcNode = null;
    }
    if (this.seq) {
      clearInterval(this.seq);
      this.seq = null;
    }
    this.pat = null;
  }

  tickSeq() {
    if (!this.ctx || !this.pat) return;
    const ahead = 0.28;
    const sd = 60 / this.pat.bpm / 2;
    while (this.seqNext < this.ctx.currentTime + ahead) {
      const st = this.seqStep % 16;
      const delay = Math.max(0, this.seqNext - this.ctx.currentTime);
      const b = this.pat.bass[st];
      if (b != null) {
        this.sfx.beep({
          f: this.pat.base * Math.pow(2, b / 12),
          d: sd * 0.95,
          w: this.pat.bassWave,
          v: 0.20,
          delay,
          dest: this.musGain
        });
      }
      const l = this.pat.lead[st];
      if (l != null) {
        this.sfx.beep({
          f: this.pat.base * 2 * Math.pow(2, l / 12),
          d: sd * 0.8,
          w: this.pat.wave,
          v: 0.08,
          delay,
          dest: this.musGain
        });
      }
      if (this.pat.hat && st % 2 === 0) {
        this.sfx.noise({
          d: 0.03, v: 0.045, fq: 6000, filter: 'highpass',
          delay, dest: this.musGain
        });
      }
      this.seqNext += sd;
      this.seqStep++;
    }
  }

  toggleMusic() {
    this.musOn = !this.musOn;
    if (this.musGain) {
      this.musGain.gain.value = this.musOn ? 0.5 : 0;
    }
    return this.musOn;
  }

  getMusOn() { return this.musOn; }
  getFightTracks() { return getFightTracks(); }
}

export { MusicPlayer, loadMusic, getPattern, getFightTracks, isLoaded, musicPatterns, FIGHT_TRACKS };
