/**
 * demo.js — Страница для отладки демо-слоя
 * Загружает персонажей, запускает бесконечную потасовку NPC
 */

import { Fighter } from './js/entities/fighter.js';
import { drawGoat, drawShadow, drawTavernBackground, drawAleMug, FRAME_SIZE } from './js/engine/renderer.js';
import { t, currentLang, getLangLabel, cycleLang, loadTranslations } from './js/i18n.js';

// ====================================================================
// ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ
// ====================================================================
const canvas = document.getElementById('demoCanvas');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

let demoLayer = null;
let fighterConfigs = [];
let gameRunning = false;

// ====================================================================
// ЗАГРУЗКА АССЕТОВ
// ====================================================================
async function loadAllAssets() {
  // 1. Загрузка переводов
  await loadTranslations('./assets/lang/');
  updateLangButton();

  // 2. Загрузка персонажей
  const fighterIds = ['bogdan', 'anton', 'pavel', 'vladimir', 'andrew', 'alice'];
  for (const id of fighterIds) {
    const resp = await fetch(`./assets/chars/${id}.json`);
    if (resp.ok) {
      const cfg = await resp.json();
      fighterConfigs.push(cfg);
    }
  }

  console.log(`Loaded ${fighterConfigs.length} fighters`);
}

// ====================================================================
// ДЕМО-СЛОЙ
// ====================================================================
class DemoLayer {
  constructor(canvas, fighterConfigs) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.fighters = [];
    this.projectiles = [];
    this.aleSpawnTimer = 200;
    this.initFighters(fighterConfigs);
  }

  initFighters(fighterConfigs) {
    this.fighters = [];
    this.spawnPositions = [
      { x: 140, y: 295 }, { x: 660, y: 295 },
      { x: 250, y: 385 }, { x: 550, y: 385 },
      { x: 400, y: 270 }, { x: 400, y: 405 },
    ];
    // Заглушка звука — ничего не воспроизводит
    const noSound = { swing: () => {}, cast: () => {}, jump: () => {} };
    for (let i = 0; i < Math.min(fighterConfigs.length, this.spawnPositions.length); i++) {
      const cfg = fighterConfigs[i];
      const f = new Fighter(cfg, false, this.spawnPositions[i].x, this.spawnPositions[i].y);
      f.demo = true;
      this.fighters.push(f);
    }
    this.noSound = noSound;
  }

  update(dt) {
    const emptyEvents = { keys: {}, justPressed: {}, joystick: { x: 0, y: 0 } };

    // Обновление демо-бойцов
    for (const f of this.fighters) {
      if (f.demo && f.state === 'down') {
        // Считаем время в нокауте, не вызывая update()
        f.downTimer = (f.downTimer || 0) + dt;
        if (f.downTimer >= 5) {
          // Респавн на исходной позиции
          const pos = this.spawnPositions[this.fighters.indexOf(f)];
          f.hp = f.maxHp;
          f.mp = f.maxMp;
          f.state = 'idle';
          f.stateTimer = 0;
          f.hitDealt = true;
          f.z = 0;
          f.vz = 0;
          f.x = pos.x;
          f.y = pos.y;
          f.aiTarget = null;
          f.aiRetargetTimer = 0;
          f.downTimer = 0;
          f.animTimer = 0;
        }
        continue;
      }
      f.update(this.fighters, this.noSound, emptyEvents);
    }

    // Обновление снарядов
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx;
      p.life--;

      let hit = false;
      for (const target of this.fighters) {
        if (target === p.owner || !target.isAlive) continue;
        if (Math.abs(target.x - p.x) < 32 && Math.abs(target.y - p.y) < 26 &&
            Math.abs(target.z + 35 - p.z) < 40) {
          target.takeDamage(p.dmg, Math.sign(p.vx) * 20, p.owner);
          hit = true;
          break;
        }
      }

      if (hit || p.life <= 0 || p.x < 0 || p.x > 800) {
        this.projectiles.splice(i, 1);
      }
    }

    // Спавн кружек
    this.aleSpawnTimer -= dt * 60;
    if (this.aleSpawnTimer <= 0 && this.projectiles.length < 3) {
      this.projectiles.push({
        x: 120 + Math.random() * 560,
        y: 235 + 30 + Math.random() * (422 - 235 - 60),
        type: 'ale',
        life: 600
      });
      this.aleSpawnTimer = 360;
    }

    // Подбор кружек
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const item = this.projectiles[i];
      if (item.type === 'ale') {
        for (const f of this.fighters) {
          if (f.isAlive && Math.abs(f.x - item.x) < 34 && Math.abs(f.y - item.y) < 22) {
            f.hp = Math.min(f.maxHp, f.hp + 35);
            f.mp = Math.min(f.maxMp, f.mp + 40);
            this.projectiles.splice(i, 1);
            break;
          }
        }
      }
    }
  }

  render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Фон
    drawTavernBackground(ctx, w, h, 235);

    // Кружки
    for (const item of this.projectiles) {
      if (item.type === 'ale') {
        drawAleMug(ctx, item.x, item.y);
      }
    }

    // Временный canvas для отрисовки козла в его локальных координатах
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = FRAME_SIZE;
    tempCanvas.height = FRAME_SIZE;
    const tempCtx = tempCanvas.getContext('2d');
    tempCtx.imageSmoothingEnabled = false;

    // Сортировка по Y (глубина)
    const sorted = [...this.fighters].sort((a, b) => a.y - b.y);
    for (const f of sorted) {
      drawShadow(ctx, f.x, f.y);

      // Рисуем козла во временный canvas, затем копируем на арену
      tempCtx.clearRect(0, 0, FRAME_SIZE, FRAME_SIZE);
      drawGoat(tempCtx, f.charConfig, f.state, f.animTimer, f.dir);

      const drawW = 86, drawH = 86;
      const drawY = f.y - f.z - drawH + 8;

      if (f.state === 'down') {
        // Поворачиваем лежащего козла вокруг нижней точки
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(tempCanvas, -drawW / 2, -drawH, drawW, drawH);
        ctx.restore();
      } else {
        ctx.drawImage(tempCanvas, f.x - drawW / 2, drawY, drawW, drawH);
      }

      // HP бар над бойцом
      if (f.isAlive) {
        const barY = drawY - 4;
        const barW = 36;
        ctx.fillStyle = '#2b0909';
        ctx.fillRect(f.x - barW / 2, barY + 3, barW, 3);
        ctx.fillStyle = '#e63946';
        ctx.fillRect(f.x - barW / 2, barY + 3,
          Math.max(0, (f.hp / f.maxHp) * barW), 3);
      }
    }
  }
}

// ====================================================================
// ИГРОВОЙ ЦИКЛ
// ====================================================================
function gameLoop() {
  if (!demoLayer) return;

  // Демо-бойцы обновляются всегда
  demoLayer.update(1 / 60);
  demoLayer.render();

  requestAnimationFrame(gameLoop);
}

// ====================================================================
// ЯЗЫК
// ====================================================================
function updateLangButton() {
  const badge = getLangLabel(currentLang);
  document.getElementById('lang-btn').textContent = badge;
}

document.getElementById('lang-btn').onclick = () => {
  cycleLang();
  updateLangButton();
};

// ====================================================================
// ЗАПУСК
// ====================================================================
async function init() {
  await loadAllAssets();
  demoLayer = new DemoLayer(canvas, fighterConfigs);
  requestAnimationFrame(gameLoop);
}

init();
