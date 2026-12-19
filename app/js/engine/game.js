/**
 * GameEngine.js — Игровой цикл, управление состояниями, коллизии снарядов
 */

import { Fighter } from '../entities/fighter.js';
import { drawGoat, drawShadow, drawTavernBackground, drawAleMug, FRAME_SIZE } from './renderer.js';

const ARENA = { topY: 235, bottomY: 422, leftX: 40, rightX: 760 };

class GameEngine {
  constructor(canvas, sound, music, i18n, renderer) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.sound = sound;
    this.music = music;
    this.i18n = i18n;
    this.renderer = renderer;

    this.fighters = [];
    this.projectiles = [];
    this.pickups = [];
    this.particles = [];
    this.score = 0;
    this.koCount = 0;
    this.aleSpawnTimer = 300;
    this.lastTarget = null;
    this.gameRunning = false;
    this.gameOverState = null;
    this.selectedFighterId = 'bogdan';
  }

  setSelectedFighter(id) {
    this.selectedFighterId = id;
  }

  startGame() {
    this.sound.init();
    this.sound.play('pick');
    this.music.startMusic('fight');

    this.gameOverState = null;
    this.fighters = [];
    this.projectiles = [];
    this.pickups = [];
    this.particles = [];
    this.score = 0;
    this.koCount = 0;
    this.lastTarget = null;
    this.aleSpawnTimer = 260;
    this.gameRunning = true;

    const spawnSpots = [
      { x: 140, y: 295 }, { x: 660, y: 295 },
      { x: 250, y: 385 }, { x: 550, y: 385 },
      { x: 400, y: 270 }, { x: 400, y: 405 }
    ];

    const playerCfg = this.fighterConfigs?.find(c => c.id === this.selectedFighterId) || this.fighterConfigs[0];
    const othersCfg = this.fighterConfigs?.filter(c => c.id !== this.selectedFighterId) || [];

    this.fighters.push(new Fighter(playerCfg, true, spawnSpots[0].x, spawnSpots[0].y));
    othersCfg.forEach((cfg, idx) => {
      const spot = spawnSpots[idx + 1];
      if (spot) {
        this.fighters.push(new Fighter(cfg, false, spot.x, spot.y));
      }
    });

    // Стартовые кружки
    for (let i = 0; i < 2; i++) {
      this.pickups.push({ x: 240 + i * 320, y: 335, type: 'ale' });
    }
  }

  update(gameEvents) {
    if (!this.gameRunning) return;

    // Обновление бойцов
    for (const f of this.fighters) {
      f.update(this.fighters, this.sound, gameEvents);
    }

    // Обновление снарядов
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx;
      p.life--;

      let hit = false;
      for (const target of this.fighters) {
        if (hit || target === p.owner || !target.isTargetable) continue;
        if (Math.abs(target.x - p.x) < 32 && Math.abs(target.y - p.y) < 26 &&
            Math.abs(target.z + 35 - p.z) < 40) {
          const result = target.takeDamage(p.dmg, Math.sign(p.vx) * 20, p.owner);
          hit = true;
        }
      }

      if (hit || p.life <= 0 || p.x < 0 || p.x > this.canvas.width) {
        if (hit) {
          const isPlayerInvolved = p.owner.isPlayer;
          this.sound.play('hit', isPlayerInvolved ? 1.0 : 0.45);
        }
        this.spawnParticles(p.x, p.y - p.z, p.color, 8);
        this.projectiles.splice(i, 1);
      }
    }

    // Спавн кружек
    if (this.pickups.length < 3) {
      this.aleSpawnTimer--;
      if (this.aleSpawnTimer <= 0) {
        this.pickups.push({
          x: 120 + Math.random() * 560,
          y: ARENA.topY + 30 + Math.random() * 145,
          type: 'ale'
        });
        this.aleSpawnTimer = 360;
      }
    }

    // Подбор предметов
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const item = this.pickups[i];
      const picker = this.fighters.find(f =>
        f.isAlive && Math.abs(f.x - item.x) < 34 && Math.abs(f.y - item.y) < 22
      );
      if (picker) {
        picker.hp = Math.min(picker.maxHp, picker.hp + 35);
        picker.mp = Math.min(picker.maxMp, picker.mp + 40);
        if (picker.isPlayer) {
          this.score += 50;
          this.sound.play('pick', 1.0);
        } else {
          this.sound.play('pick', 0.4);
        }
        this.spawnParticles(item.x, item.y - 16, '#ffcc33', 10);
        this.pickups.splice(i, 1);
      }
    }

    // Частицы
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.life--;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    // Проверка конца игры
    this.checkGameOver();
  }

  checkGameOver() {
    const player = this.fighters.find(f => f.isPlayer);
    const aliveEnemies = this.fighters.filter(f => !f.isPlayer && f.isAlive);

    if (!player || !player.isAlive) {
      this.gameRunning = false;
      const winner = aliveEnemies[0];
      this.gameOverState = {
        win: false,
        winnerId: winner ? winner.charConfig.id : null,
        ko: this.koCount,
        score: this.score
      };
    } else if (aliveEnemies.length === 0) {
      this.gameRunning = false;
      this.score += 300;
      this.sound.play('win', 1.0);
      this.gameOverState = {
        win: true,
        playerId: player.charConfig.id,
        ko: this.koCount,
        score: this.score
      };
    }
  }

  spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 6,
        vy: (Math.random() - 0.8) * 6,
        color,
        life: 16 + Math.random() * 10
      });
    }
  }

  render() {
    // Не рендерить когда демо-слой активен (экран выбора бойцов)
    if (!this.gameRunning && !this.gameOverState) return;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Фон
    drawTavernBackground(ctx, w, h, ARENA.topY);

    // Кружки
    for (const item of this.pickups) {
      drawAleMug(ctx, item.x, item.y);
    }

    // Сортировка по Y (глубина)
    const sorted = [...this.fighters].sort((a, b) => a.y - b.y);
    for (const f of sorted) {
      drawShadow(ctx, f.x, f.y);
      this.drawFighter(ctx, f);
    }

    // Снаряды
    for (const p of this.projectiles) {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y - p.z, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y - p.z, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Частицы
    for (const pt of this.particles) {
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
    }

    // HUD
    if (this.gameRunning) {
      this.renderHUD(ctx);
    }
  }

  drawFighter(ctx, fighter) {
    const frames = this.spriteSheets?.[fighter.charConfig.id];
    if (frames) {
      // Используем спрайтшит если доступен
      const frameIdx = this.getFrameIndex(fighter);
      const sprite = frames[frameIdx] || frames[0];
      const drawW = 86, drawH = 86;
      const drawY = fighter.y - fighter.z - drawH + 8;
      ctx.save();
      ctx.translate(fighter.x, drawY + drawH / 2);
      if (fighter.dir < 0) ctx.scale(-1, 1);
      ctx.drawImage(sprite, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    } else {
      // Процедурная отрисовка
      const drawY = fighter.y - fighter.z - FRAME_SIZE + 8;
      if (fighter.state === 'down') {
        // Поворачиваем лежащего козла
        ctx.save();
        ctx.translate(fighter.x, fighter.y);
        ctx.rotate(Math.PI / 2);
        drawGoat(ctx, fighter.charConfig, fighter.state, fighter.animTimer, fighter.dir);
        ctx.restore();
      } else {
        drawGoat(ctx, fighter.charConfig, fighter.state, fighter.animTimer, fighter.dir);
      }
      ctx.drawImage(this.getFrameCanvas(fighter.charConfig, fighter.state, fighter.animTimer),
        fighter.x - FRAME_SIZE / 2, drawY);
    }

    // Имя и HP бар
    if (fighter.isAlive) {
      this.drawFighterInfo(ctx, fighter);
    }
  }

  getFrameIndex(fighter) {
    const stateMap = {
      idle: 0, walk: 1, jump: 2, punch: 3, kick: 4,
      block: 5, magic: 6, hurt: 7, down: 8
    };
    let base = stateMap[fighter.state] ?? 0;
    if (fighter.state === 'walk') {
      base = Math.floor(fighter.animTimer / 8) % 2 === 0 ? 1 : 0;
    }
    return base;
  }

  drawFighterInfo(ctx, fighter) {
    const displayName = this.i18n.getFighterName?.(fighter.charConfig.id) || fighter.charConfig.id;
    const drawY = fighter.y - fighter.z - FRAME_SIZE - 4;

    ctx.font = 'bold 11px Courier New';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#000';
    ctx.fillText(displayName, fighter.x + 1, drawY + 1);
    ctx.fillStyle = fighter.isPlayer ? '#ffcc33' : '#f4e8d1';
    ctx.fillText(displayName, fighter.x, drawY);

    const barW = 36;
    ctx.fillStyle = '#2b0909';
    ctx.fillRect(fighter.x - barW / 2, drawY + 3, barW, 3);
    ctx.fillStyle = fighter.isPlayer ? '#4ade80' : '#e63946';
    ctx.fillRect(fighter.x - barW / 2, drawY + 3,
      Math.max(0, (fighter.hp / fighter.maxHp) * barW), 3);
  }

  renderHUD(ctx) {
    // Верхняя панель
    ctx.fillStyle = 'rgba(15, 8, 4, 0.9)';
    ctx.fillRect(0, 0, this.canvas.width, 54);
    ctx.fillStyle = '#6b3e1e';
    ctx.fillRect(0, 52, this.canvas.width, 2);

    const player = this.fighters.find(f => f.isPlayer);
    if (player) {
      this.drawStatusSlot(ctx, player, 14, 7, true);
    }

    const aliveCount = this.fighters.filter(f => f.isAlive).length;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcc33';
    ctx.font = 'bold 13px Courier New';
    ctx.fillText(`${this.i18n.t('hud_survivors', { n: aliveCount })} / ${this.fighters.length}`, this.canvas.width / 2, 21);
    ctx.fillStyle = '#f4e8d1';
    ctx.font = '12px Courier New';
    ctx.fillText(`${this.i18n.t('hud_kos', { n: this.koCount })}  ${this.i18n.t('hud_score', { n: this.score })}`, this.canvas.width / 2, 39);

    const enemy = (this.lastTarget && this.lastTarget.isAlive)
      ? this.lastTarget
      : this.fighters.find(f => !f.isPlayer && f.isAlive);

    if (enemy) {
      this.drawStatusSlot(ctx, enemy, this.canvas.width - 254, 7, false);
    }
  }

  drawStatusSlot(ctx, fighter, x, y, isLeft) {
    ctx.fillStyle = '#241309';
    ctx.fillRect(x, y, 40, 40);
    ctx.strokeStyle = isLeft ? '#ffcc33' : '#d93829';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 40, 40);

    const frames = this.spriteSheets?.[fighter.charConfig.id];
    if (frames && frames[0]) {
      const f = frames[0];
      ctx.drawImage(f, f.width * 0.1, f.height * 0.04,
        f.width * 0.8, f.height * 0.8, x + 2, y + 2, 36, 36);
    }

    const barX = x + 48;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px Courier New';
    const name = this.i18n.getFighterName?.(fighter.charConfig.id) || fighter.charConfig.id.toUpperCase();
    ctx.fillText(name.toUpperCase(), barX, y + 11);

    ctx.fillStyle = '#3b0d0d';
    ctx.fillRect(barX, y + 15, 180, 10);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(barX, y + 15, Math.max(0, (fighter.hp / fighter.maxHp) * 180), 10);

    ctx.fillStyle = '#0d213b';
    ctx.fillRect(barX, y + 28, 180, 8);
    ctx.fillStyle = '#3a86ff';
    ctx.fillRect(barX, y + 28, Math.max(0, (fighter.mp / fighter.maxMp) * 180), 8);
  }
}

export { GameEngine };
