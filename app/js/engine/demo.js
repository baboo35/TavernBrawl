/**
 * demo.js — Фоновая потасовка NPC на экране выбора бойцов
 * Использует те же объекты Fighter, что и GameEngine.
 */

import { Fighter } from '../entities/fighter.js';
import { drawGoat, drawShadow, drawTavernBackground, drawAleMug, FRAME_SIZE } from './renderer.js';

const ARENA = { topY: 235, bottomY: 422, leftX: 40, rightX: 760 };

/** Основной класс демо-слоя */
class DemoLayer {
  constructor(canvas, fighterConfigs) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.fighters = [];
    this.projectiles = [];
    this.aleSpawnTimer = 200;
  }

  /** Создать демо-бойцов из конфигов */
  initFighters(fighterConfigs) {
    this.fighters = [];
    const positions = [
      { x: 140, y: 295 }, { x: 660, y: 295 },
      { x: 250, y: 385 }, { x: 550, y: 385 },
      { x: 400, y: 270 }, { x: 400, y: 405 },
    ];
    // Заглушка звука — ничего не воспроизводит
    const noSound = { swing: () => {}, cast: () => {}, jump: () => {} };
    for (let i = 0; i < Math.min(fighterConfigs.length, positions.length); i++) {
      const cfg = fighterConfigs[i];
      const f = new Fighter(cfg, false, positions[i].x, positions[i].y);
      f.demo = true;
      this.fighters.push(f);
    }
    this.noSound = noSound;
  }

  /** Обновить демо-бойцов (вызывается из gameLoop) */
  update(dt) {
    const emptyEvents = { keys: {}, justPressed: {}, joystick: { x: 0, y: 0 } };

    // Обновление демо-бойцов
    for (const f of this.fighters) {
      if (f.demo && f.state === 'down' && f.stateTimer > 90) {
        // Респавн через ~1.5с после KO
        f.hp = f.maxHp;
        f.mp = f.maxMp;
        f.state = 'idle';
        f.stateTimer = 0;
        f.hitDealt = true;
        f.x = ARENA.leftX + 50 + Math.random() * (ARENA.rightX - ARENA.leftX - 100);
        f.y = ARENA.topY + 30 + Math.random() * (ARENA.bottomY - ARENA.topY - 60);
        f.z = 0;
        f.vz = 0;
        f.aiTarget = null;
        f.aiRetargetTimer = 0;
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
        y: ARENA.topY + 30 + Math.random() * 145,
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

  /** Отрендерить демо (вызывается из gameLoop) */
  render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Фон
    drawTavernBackground(ctx, w, h, ARENA.topY);

    // Кружки
    for (const item of this.projectiles) {
      if (item.type === 'ale') {
        drawAleMug(ctx, item.x, item.y);
      }
    }

    // Сортировка по Y (глубина)
    const sorted = [...this.fighters].sort((a, b) => a.y - b.y);
    for (const f of sorted) {
      drawShadow(ctx, f.x, f.y);

      // Масштабирование и позиционирование козла на арене
      const drawY = f.y - f.z - FRAME_SIZE + 8;
      ctx.save();
      ctx.translate(f.x, drawY + FRAME_SIZE / 2);
      if (f.dir < 0) ctx.scale(-1, 1);
      drawGoat(ctx, f.charConfig, f.state, f.animTimer, 1);
      ctx.restore();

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

export { DemoLayer };

