/**
 * demo.js — Фоновая потасовка NPC на экране выбора бойцов
 * Независимый от GameEngine цикл: AI, физика, рендер.
 * Запускается при показе select-screen, останавливается при старте боя.
 */

import { drawGoat, drawShadow, drawTavernBackground, drawAleMug, FRAME_SIZE } from './renderer.js';

const ARENA = { topY: 235, bottomY: 422, leftX: 40, rightX: 760 };
const GRAV = 0.45;

/** Создаёт одного демо-бойца */
function createDemoFighter(cfg, x, y) {
  return {
    charConfig: cfg,
    x, y, z: 0, vz: 0,
    dir: Math.random() < 0.5 ? 1 : -1,
    hp: cfg.maxHp, maxHp: cfg.maxHp,
    mp: cfg.maxMp, maxMp: cfg.maxMp,
    state: 'idle', stateTimer: 0,
    animTimer: Math.random() * 20,
    aiTimer: 0.15 + Math.random() * 0.4,
    aiCooldown: 0,
    hitDealt: true,
    isAlive: true,
    flash: 0,
    downTimer: 0,
    invuln: 0,
    target: null,
  };
}

/** Создаёт 6 демо-бойцов */
function createDemoFighters(fighterConfigs) {
  const fighters = [];
  const positions = [
    { x: 140, y: 295 }, { x: 660, y: 295 },
    { x: 250, y: 385 }, { x: 550, y: 385 },
    { x: 400, y: 270 }, { x: 400, y: 405 },
  ];
  for (let i = 0; i < Math.min(fighterConfigs.length, positions.length); i++) {
    fighters.push(createDemoFighter(fighterConfigs[i], positions[i].x, positions[i].y));
  }
  return fighters;
}

/** Ближайшая цель */
function findTarget(fighter, allFighters) {
  let best = null, bestDist = Infinity;
  for (const other of allFighters) {
    if (other === fighter || !other.isAlive) continue;
    const d = Math.hypot(other.x - fighter.x, other.y - fighter.y);
    if (d < bestDist) { bestDist = d; best = other; }
  }
  return best;
}

/** Обновление AI */
function updateAI(fighter, allFighters, dt) {
  if (!fighter.isAlive) return;

  fighter.animTimer++;
  fighter.flash = Math.max(0, fighter.flash - dt);
  fighter.invuln = Math.max(0, fighter.invuln - dt);

  // Физика прыжка
  if (fighter.z > 0 || fighter.vz !== 0) {
    fighter.z += fighter.vz;
    fighter.vz -= GRAV;
    if (fighter.z <= 0) {
      fighter.z = 0;
      fighter.vz = 0;
      if (fighter.state === 'jump') fighter.state = 'idle';
    }
  }

  // Таймер состояния
  if (fighter.stateTimer > 0) {
    fighter.stateTimer -= dt * 60;
    if (fighter.stateTimer <= 0) {
      if (fighter.state === 'hurt') fighter.state = 'idle';
      else if (fighter.state === 'punch' || fighter.state === 'kick') fighter.state = 'idle';
      else if (fighter.state === 'magic') fighter.state = 'idle';
    }
  }

  if (fighter.aiCooldown > 0) fighter.aiCooldown -= dt;

  // Восстановление маны
  fighter.mp = Math.min(fighter.maxMp, fighter.mp + 5 * dt);

  const target = findTarget(fighter, allFighters);
  if (!target) { fighter.state = 'idle'; return; }

  const dx = target.x - fighter.x;
  const dy = target.y - fighter.y;
  const dist = Math.hypot(dx, dy);

  if (dx !== 0) fighter.dir = Math.sign(dx);

  // Магия издалека
  if (fighter.aiCooldown <= 0 && dist > 130 && dist < 380 &&
      fighter.mp >= 35 && Math.random() < 0.03) {
    fighter.mp -= 35;
    fighter.state = 'magic';
    fighter.stateTimer = 20;
    fighter.hitDealt = false;
    fighter.aiCooldown = 65;
    return;
  }

  // Ближний бой
  if (dist <= 64 && Math.abs(dy) <= 24) {
    if (fighter.aiCooldown <= 0) {
      fighter.state = fighter.stateTimer > 0 ? 'kick' : 'punch';
      fighter.stateTimer = fighter.state === 'kick' ? 15 : 12;
      fighter.hitDealt = false;
      fighter.aiCooldown = 26 + Math.random() * 20;
      return;
    } else {
      // Стрейф
      fighter.y += Math.sin(fighter.animTimer * 0.08) * 1.2;
      fighter.state = 'walk';
      return;
    }
  }

  // Движение к цели
  const stopDist = 46;
  const moveSpeed = fighter.charConfig.speed * 0.85;
  if (dist > stopDist) {
    fighter.x += (dx / dist) * moveSpeed;
    fighter.y += (dy / dist) * moveSpeed * 0.7;
    fighter.state = 'walk';
  } else {
    fighter.state = 'idle';
  }

  // Ограничение арены
  fighter.x = Math.max(ARENA.leftX, Math.min(ARENA.rightX, fighter.x));
  fighter.y = Math.max(ARENA.topY + 10, Math.min(ARENA.bottomY - 10, fighter.y));
}

/** Проверка хита по melee */
function checkMeleeHit(fighter, allFighters) {
  if (fighter.hitDealt) return;
  if (fighter.state !== 'punch' && fighter.state !== 'kick') return;

  const reach = fighter.state === 'kick' ? 76 : 68;
  const baseDmg = fighter.state === 'kick' ? 11 : 7;
  const dmg = Math.round(baseDmg * fighter.charConfig.power);

  for (const other of allFighters) {
    if (other === fighter || !other.isAlive) continue;
    const ddx = other.x - fighter.x;
    const ddy = Math.abs(other.y - fighter.y);
    const ddz = Math.abs(other.z - fighter.z);

    const inFront = fighter.dir > 0
      ? (ddx >= -14 && ddx <= reach)
      : (ddx <= 14 && ddx >= -reach);

    if (inFront && ddy <= 28 && ddz <= 40) {
      takeDamage(other, dmg, fighter.dir * (fighter.state === 'kick' ? 18 : 11), fighter);
      fighter.hitDealt = true;
    }
  }
}

/** Нанесение урона */
function takeDamage(fighter, dmg, knockbackX, attacker) {
  if (fighter.state === 'down' || !fighter.isAlive) return;

  // Блок
  if (fighter.state === 'block' && Math.sign(knockbackX) !== fighter.dir) {
    const blockedDmg = Math.max(1, Math.round(dmg * 0.2));
    fighter.hp = Math.max(0, fighter.hp - blockedDmg);
    fighter.x += knockbackX * 0.35;
    return;
  }

  fighter.hp = Math.max(0, fighter.hp - dmg);
  fighter.x += knockbackX;
  fighter.flash = 0.16;

  if (fighter.hp <= 0) {
    fighter.state = 'down';
    fighter.downTimer = 0;
    fighter.vz = 4.5;
    fighter.isAlive = false;
  } else if (dmg >= 19 || fighter.z > 0) {
    fighter.state = 'down';
    fighter.stateTimer = 34;
    fighter.vz = 4.0;
  } else {
    fighter.state = 'hurt';
    fighter.stateTimer = 14;
  }
}

/** Возрождение демо-бойца */
function resetDemoFighter(fighter) {
  fighter.hp = fighter.maxHp;
  fighter.mp = fighter.maxMp;
  fighter.state = 'idle';
  fighter.stateTimer = 0;
  fighter.isAlive = true;
  fighter.downTimer = 0;
  fighter.invuln = 1.5;
  fighter.x = ARENA.leftX + 50 + Math.random() * (ARENA.rightX - ARENA.leftX - 100);
  fighter.y = ARENA.topY + 30 + Math.random() * (ARENA.bottomY - ARENA.topY - 60);
  fighter.z = 0;
  fighter.vz = 0;
}

/** Обновление снарядов */
function updateProjectiles(projectiles, allFighters, dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.x += p.vx;
    p.life -= dt * 60;

    let hit = false;
    for (const target of allFighters) {
      if (target === p.owner || !target.isAlive) continue;
      if (Math.abs(target.x - p.x) < 32 && Math.abs(target.y - p.y) < 26 &&
          Math.abs(target.z + 35 - p.z) < 40) {
        const dmg = Math.round(16 * p.owner.charConfig.power);
        takeDamage(target, dmg, Math.sign(p.vx) * 20, p.owner);
        hit = true;
        break;
      }
    }

    if (hit || p.life <= 0 || p.x < 0 || p.x > 800) {
      projectiles.splice(i, 1);
    }
  }
}

/** Спавн кружек эля */
function spawnAle(projectiles, dt) {
  // Для демо достаточно просто спавнить кружки на арене
}

/** Рендер демо-бойца */
function renderDemoFighter(ctx, fighter) {
  drawShadow(ctx, fighter.x, fighter.y);

  if (fighter.flash > 0) {
    ctx.globalAlpha = 0.5 + Math.sin(fighter.flash * 30) * 0.3;
  }

  drawGoat(ctx, fighter.charConfig, fighter.state, fighter.animTimer, fighter.dir);

  ctx.globalAlpha = 1;

  // HP бар над бойцом
  if (fighter.isAlive) {
    const drawY = fighter.y - fighter.z - FRAME_SIZE - 4;
    const barW = 36;
    ctx.fillStyle = '#2b0909';
    ctx.fillRect(fighter.x - barW / 2, drawY + 3, barW, 3);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(fighter.x - barW / 2, drawY + 3,
      Math.max(0, (fighter.hp / fighter.maxHp) * barW), 3);
  }
}

/** Основной класс демо-слоя */
class DemoLayer {
  constructor(canvas, fighterConfigs) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.fighters = createDemoFighters(fighterConfigs);
    this.projectiles = [];
    this.aleSpawnTimer = 200;
    this.running = false;
    this.lastTime = 0;
    this.animFrameId = null;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.loop();
  }

  stop() {
    this.running = false;
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
  }

  loop() {
    if (!this.running) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);

    this.update(dt);
    this.render();

    this.animFrameId = requestAnimationFrame(() => this.loop());
  }

  update(dt) {
    // Обновление демо-бойцов
    for (const f of this.fighters) {
      if (!f.isAlive) {
        f.downTimer += dt;
        if (f.downTimer > 1.8) {
          resetDemoFighter(f);
        }
        continue;
      }
      updateAI(f, this.fighters, dt);
      checkMeleeHit(f, this.fighters);
    }

    // Обновление снарядов
    updateProjectiles(this.projectiles, this.fighters, dt);

    // Спавн кружек
    this.aleSpawnTimer -= dt * 60;
    if (this.aleSpawnTimer <= 0 && this.projectiles.length < 3) {
      this.projectiles.push({
        x: 120 + Math.random() * 560,
        y: ARENA.topY + 30 + Math.random() * 145,
        z: 20,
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
      } else {
        // Снаряды
      }
    }
  }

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
      renderDemoFighter(ctx, f);
    }
  }
}

export { DemoLayer };
