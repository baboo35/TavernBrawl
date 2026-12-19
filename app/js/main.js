/**
 * main.js — Точка входа. Собирает все модули вместе.
 */

import { sound, loadSFX, isLoaded as sfxIsLoaded, sfxData } from './sound/sfx.js';
import { MusicPlayer, loadMusic, isLoaded as musicIsLoaded, FIGHT_TRACKS, musicPatterns } from './sound/music.js';
import { t, currentLang, getLangLabel, cycleLang, setLang, loadTranslations } from './i18n.js';
import { InputManager } from './ui/input.js';
import { OverlayManager } from './ui/overlay.js';
import { GameEngine } from './engine/game.js';
import { DemoLayer } from './engine/demo.js';
import { drawGoat, drawFace, FRAME_SIZE } from './engine/renderer.js';

// ====================================================================
// КОНФИГ БОЙЦОВ — загружается из assets/chars/*.json
// ====================================================================
const FIGHTER_CONFIGS = [];

// ====================================================================
// ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ
// ====================================================================
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const demoCanvas = document.getElementById('demoCanvas');
const demoCtx = demoCanvas.getContext('2d');
demoCtx.imageSmoothingEnabled = false;

let selectedFighterId = 'bogdan';
let loaderState = { phase: 'loading', done: 0, total: 0, ok: 0, pct: 0, lastStepObj: null };
let gameOverState = null;
let spriteSheets = {};

// ====================================================================
// ИНИЦИАЛИЗАЦИЯ МОДУЛЕЙ
// ====================================================================
const input = new InputManager();
const music = new MusicPlayer(sound);
const overlay = new OverlayManager();
const game = new GameEngine(canvas, sound, music, { t, getFighterName }, {});
game.fighterConfigs = FIGHTER_CONFIGS;
game.spriteSheets = spriteSheets;

// Демо-слой — фоновая потасовка NPC на экране выбора
let demo = null;

// ====================================================================
// УТИЛИТЫ
// ====================================================================
function getFighterName(id) {
  return t(`name_${id}`) || id;
}

function getFighterRole(id) {
  return t(`role_${id}`) || '';
}

function updateUI() {
  document.documentElement.lang = currentLang === 'by' ? 'be' : currentLang;
  const badge = getLangLabel(currentLang);
  document.getElementById('global-lang-btn').textContent = badge;
  document.getElementById('hud-lang-btn').textContent = badge;

  // Loader
  document.getElementById('loader-subtitle').textContent = t('loader_subtitle');
  document.getElementById('retry-load-btn').textContent = t('loader_btn_retry');

  const enterBtn = document.getElementById('enter-game-btn');
  const detailEl = document.getElementById('loader-detail');
  if (loaderState.phase === 'init') {
    enterBtn.textContent = t('loader_btn_loading');
    detailEl.textContent = t('loader_init');
  } else if (loaderState.phase === 'loading') {
    enterBtn.textContent = t('loader_btn_loading');
    detailEl.textContent = t('loader_step', {
      done: loaderState.done,
      total: loaderState.total,
      pct: loaderState.pct,
      label: loaderState.lastStepObj?.name || ''
    });
  } else if (loaderState.phase === 'done') {
    enterBtn.textContent = t('loader_btn_play');
    detailEl.textContent = loaderState.ok === loaderState.total
      ? t('loader_done_ok', { total: loaderState.total })
      : t('loader_done_warn', { ok: loaderState.ok, total: loaderState.total });
  }

  // Select screen
  document.getElementById('select-subtitle').textContent = t('select_subtitle');
  document.getElementById('status-banner').textContent = t('select_banner');
  document.getElementById('controls-hint').innerHTML = t('controls_hint');
  document.getElementById('start-btn').textContent = t('start_btn');

  // Music/Sound buttons
  document.getElementById('toggle-music-btn').textContent = music.getMusOn() ? t('music_on') : t('music_off');
  document.getElementById('menu-music-btn').textContent = music.getMusOn() ? t('music_on') : t('music_off');
  document.getElementById('toggle-sound-btn').textContent = sound.getSfxOn() ? t('sound_on') : t('sound_off');

  // Game over screen
  const goEl = document.getElementById('gameover-screen');
  document.getElementById('restart-btn').textContent = t('result_again');
  document.getElementById('menu-btn').textContent = t('result_menu');
  if (goEl && !goEl.classList.contains('hidden') && game.gameOverState) {
    const go = game.gameOverState;
    document.getElementById('gameover-title').textContent = go.win ? t('result_win') : t('result_lose');
    document.getElementById('gameover-stats').textContent = go.win
      ? `${t('result_winner', { name: getFighterName(go.playerId) })} • ${t('result_kos', { n: go.ko })}`
      : `${t('result_winner', { name: getFighterName(go.winnerId) })} • ${t('result_kos', { n: go.ko })}`;
  }

  // Перерисовать карточки бойцов при смене языка
  renderRoster();
}

// ====================================================================
// ЗАГРУЗКА АССЕТОВ
// ====================================================================
async function loadAllGameAssets() {
  const progressEl = document.getElementById('loader-progress');
  const enterBtn = document.getElementById('enter-game-btn');
  const retryBtn = document.getElementById('retry-load-btn');

  // Очистка состояния перед повторной загрузкой
  FIGHTER_CONFIGS.length = 0;
  Object.keys(spriteSheets).forEach(k => delete spriteSheets[k]);

  // Очистка музыкальных и звуковых паттернов
  Object.keys(musicPatterns).forEach(k => delete musicPatterns[k]);
  Object.keys(sfxData).forEach(k => delete sfxData[k]);

  enterBtn.disabled = true;
  retryBtn.classList.add('hidden');
  progressEl.style.width = '0%';
  updateUI();

  let totalAssets = 0;
  let doneCount = 0;
  let okCount = 0;

  function onStep(success, stepObj) {
    doneCount++;
    if (success) okCount++;
    const pct = Math.min(100, Math.round((doneCount / totalAssets) * 100));
    progressEl.style.width = `${pct}%`;
    loaderState = {
      phase: doneCount >= totalAssets ? 'done' : 'loading',
      done: doneCount, total: totalAssets, ok: okCount, pct, lastStepObj: stepObj
    };
    if (doneCount >= totalAssets) {
      enterBtn.disabled = false;
      if (okCount !== totalAssets) retryBtn.classList.remove('hidden');
    }
    updateUI();
  }

  try {
    // 1. Загрузка персонажей из отдельных JSON-файлов
    const fighterIds = ['bogdan', 'anton', 'pavel', 'vladimir', 'andrew', 'alice'];
    for (const id of fighterIds) {
      const charsResp = await fetch(`./assets/chars/${id}.json`);
      if (charsResp.ok) {
        const cfg = await charsResp.json();
        FIGHTER_CONFIGS.push(cfg);
        game.fighterConfigs = FIGHTER_CONFIGS;
        // nameKey уже содержит ключ для t(), используем его напрямую
        onStep(true, { type: 'fighter', id: cfg.id, name: cfg.nameKey });
      } else {
        onStep(false, { type: 'fighter', id, name: id });
      }
    }

    // Теперь считаем общее количество — бойцы уже загружены
    totalAssets = FIGHTER_CONFIGS.length + FIGHT_TRACKS.length + 1 + 2; // бойцы + музыка + звуки + фон
    loaderState = { phase: 'loading', done: doneCount, total: totalAssets, ok: okCount, pct: 0, lastStepObj: null };
    updateUI();

    // 2. Создание спрайтов для каждого бойца (локально, не асет)
    console.log('main: Loaded', FIGHTER_CONFIGS.length, 'fighters');
    for (const cfg of FIGHTER_CONFIGS) {
      spriteSheets[cfg.id] = createFallbackFrames(cfg);
    }

    // 3. Загрузка музыки из JSON
    await loadMusic('./assets/music/');
    for (const track of FIGHT_TRACKS) {
      onStep(true, { type: 'raw', raw: track });
    }

    // 4. Загрузка звуков из JSON
    await loadSFX('./assets/sounds/');
    onStep(true, { type: 'raw', raw: 'sounds' });

    // 5. Фон (процедурный)
    onStep(true, { type: 'key', key: 'asset_wall' });
    onStep(true, { type: 'key', key: 'asset_floor' });

  } catch (err) {
    console.error('Ошибка загрузки ассетов:', err);
    onStep(false, { type: 'error', name: err.message });
  }
}

/** Создаёт процедурные "кадры" для бойца */
function createFallbackFrames(cfg) {
  const frames = [];
  const states = ['idle', 'walk', 'jump', 'punch', 'kick', 'block', 'magic', 'hurt', 'down'];
  for (const state of states) {
    const fCanvas = document.createElement('canvas');
    fCanvas.width = FRAME_SIZE;
    fCanvas.height = FRAME_SIZE;
    const fCtx = fCanvas.getContext('2d');
    fCtx.imageSmoothingEnabled = false;
    drawGoat(fCtx, cfg, state, Math.random() * 20, 1);
    frames.push(fCanvas);
  }
  return frames;
}

// ====================================================================
// РЕНДЕР РОСТЕРА
// ====================================================================
function renderRoster() {
  // Не рендерить, если персонажи ещё не загружены
  if (!FIGHTER_CONFIGS.length) return;

  const grid = document.getElementById('roster-grid');
  grid.innerHTML = '';

  FIGHTER_CONFIGS.forEach((cfg) => {
    const card = document.createElement('div');
    card.className = 'fighter-card' + (cfg.id === selectedFighterId ? ' selected' : '');
    card.onclick = () => {
      sound.init();
      sound.play('block', 0.6);
      selectedFighterId = cfg.id;
      renderRoster();
    };

    const pBox = document.createElement('div');
    pBox.className = 'portrait-box';
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 64;
    pCanvas.height = 64;
    const pCtx = pCanvas.getContext('2d');
    pCtx.imageSmoothingEnabled = false;

    const frames = spriteSheets[cfg.id];
    if (frames && frames[0]) {
      pCtx.drawImage(frames[0], 0, 0, FRAME_SIZE, FRAME_SIZE, 0, 0, 64, 64);
    }
    pBox.appendChild(pCanvas);

    const nameEl = document.createElement('div');
    nameEl.className = 'fighter-name';
    nameEl.textContent = getFighterName(cfg.id);

    const roleEl = document.createElement('div');
    roleEl.className = 'fighter-role';
    roleEl.textContent = t(cfg.roleKey) || '';

    card.appendChild(pBox);
    card.appendChild(nameEl);
    card.appendChild(roleEl);
    grid.appendChild(card);
  });
}

// ====================================================================
// ИГРОВОЙ ЦИКЛ
// ====================================================================
function gameLoop() {
  // Демо-бойцы обновляются всегда (свой canvas, свой z-index)
  if (demo) {
    demo.update(1 / 60);
    demo.render();
  }

  // Обновление
  if (game.gameRunning) {
    const state = input.getState();
    game.update(state);
    input.clearJustPressed();
    game.render();
  } else if (game.gameOverState) {
    game.render();
  }

  // Показать экран game over когда бой закончен
  if (game.gameOverState && document.getElementById('gameover-screen').classList.contains('hidden')) {
    const go = game.gameOverState;
    const titleEl = document.getElementById('gameover-title');
    const statsEl = document.getElementById('gameover-stats');
    titleEl.textContent = go.win ? t('result_win') : t('result_lose');
    statsEl.textContent = go.win
      ? `${t('result_winner', { name: getFighterName(go.playerId) })} • ${t('result_kos', { n: go.ko })}`
      : `${t('result_winner', { name: getFighterName(go.winnerId) })} • ${t('result_kos', { n: go.ko })}`;
    document.getElementById('select-screen').classList.add('hidden');
    document.getElementById('gameover-screen').classList.remove('hidden');
    document.getElementById('mobile-controls').classList.add('hidden');
    music.startMusic('menu');
  }

  requestAnimationFrame(gameLoop);
}

// ====================================================================
// ОБРАБОТЧИКИ СОБЫТИЙ
// ====================================================================

// Переключение языка
document.getElementById('global-lang-btn').onclick = () => {
  sound.init();
  sound.play('block', 0.65);
  cycleLang();
  updateUI();
};

document.getElementById('hud-lang-btn').onclick = () => {
  sound.init();
  sound.play('block', 0.65);
  cycleLang();
  updateUI();
};

// Музыка
function updateMusicButtonsUI() {
  const label = music.getMusOn() ? t('music_on') : t('music_off');
  document.getElementById('toggle-music-btn').textContent = label;
  document.getElementById('menu-music-btn').textContent = label;
}

document.getElementById('toggle-music-btn').onclick = () => {
  music.toggleMusic();
  updateMusicButtonsUI();
};

document.getElementById('menu-music-btn').onclick = () => {
  music.toggleMusic();
  updateMusicButtonsUI();
};

// Звук
document.getElementById('toggle-sound-btn').onclick = () => {
  const enabled = sound.toggleSfx();
  document.getElementById('toggle-sound-btn').textContent = enabled ? t('sound_on') : t('sound_off');
};

// Сенсорные кнопки
input.setupTouchButtons(document.getElementById('mobile-controls'));

// Кнопка "Играть"
document.getElementById('enter-game-btn').onclick = () => {
  sound.init();
  music.init(sound);
  sound.play('pick', 0.85);
  document.getElementById('loader-screen').classList.add('hidden');
  document.getElementById('select-screen').classList.remove('hidden');
  music.startMusic('menu');
};

// Кнопка "Повторить загрузку"
document.getElementById('retry-load-btn').onclick = loadAllGameAssets;

// Кнопка "Начать бой"
document.getElementById('start-btn').onclick = () => {
  sound.init();
  music.init(sound);
  sound.play('pick', 0.85);
  game.setSelectedFighter(selectedFighterId);
  game.startGame();
  document.getElementById('select-screen').classList.add('hidden');
  document.getElementById('mobile-controls').classList.remove('hidden');
};

// Кнопка "Реванш"
document.getElementById('restart-btn').onclick = () => {
  sound.init();
  sound.play('block', 0.6);
  game.gameOverState = null;
  document.getElementById('gameover-screen').classList.add('hidden');
  music.startMusic('menu');
  game.startGame();
};

// Кнопка "В меню"
document.getElementById('menu-btn').onclick = () => {
  sound.init();
  sound.play('block', 0.6);
  game.gameOverState = null;
  document.getElementById('gameover-screen').classList.add('hidden');
  document.getElementById('select-screen').classList.remove('hidden');
  music.startMusic('menu');
  renderRoster();
};

// Кнопка "Начать бой"
document.getElementById('start-btn').onclick = () => {
  sound.init();
  music.init(sound);
  sound.play('pick', 0.85);
  game.setSelectedFighter(selectedFighterId);
  game.startGame();
  document.getElementById('select-screen').classList.add('hidden');
  document.getElementById('mobile-controls').classList.remove('hidden');
};

// ====================================================================
// ЗАПУСК
// ====================================================================
async function init() {
  // 1. Загрузка переводов из JSON
  await loadTranslations('./assets/lang/');

  // 2. Инициализация UI после загрузки переводов
  updateUI();

  // 3. Загрузка всех игровых ассетов (персонажи, музыка, звуки)
  await loadAllGameAssets();

  // 4. Перерисовка ростера после загрузки персонажей
  renderRoster();

  // 5. Создание демо-слоя
  demo = new DemoLayer(demoCanvas, FIGHTER_CONFIGS);
  demo.initFighters(FIGHTER_CONFIGS);

  // 6. Запуск игрового цикла
  requestAnimationFrame(gameLoop);
}

init();
