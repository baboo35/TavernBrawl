/**
 * Fighter.js — Сущность бойца
 * Чистый класс с данными и поведением
 */

const STATE_KEYS = ['idle', 'walk', 'jump', 'punch', 'kick', 'block', 'magic', 'hurt', 'down'];
const GRAVITY = 880;
const JUMP_VEL = 330;
const ARENA = { topY: 235, bottomY: 422, leftX: 40, rightX: 760 };
const SPECIAL_COST = 35;

class Fighter {
  constructor(charConfig, isPlayer, x, y) {
    this.charConfig = charConfig;
    this.isPlayer = isPlayer;
    this.x = x;
    this.y = y;
    this.z = 0;
    this.vz = 0;
    this.dir = x < 400 ? 1 : -1;

    this.hp = charConfig.maxHp;
    this.maxHp = charConfig.maxHp;
    this.mp = charConfig.maxMp;
    this.maxMp = charConfig.maxMp;

    this.state = 'idle';
    this.stateTimer = 0;
    this.animTimer = Math.floor(Math.random() * 20);
    this.comboStep = 0;
    this.hitDealt = false;
    this.aiCooldown = 15 + Math.floor(Math.random() * 25);
    this.aiTarget = null;
    this.aiRetargetTimer = 0;
    this.aiStuckTimer = 0;
    this.prevX = x;
    this.prevY = y;
  }

  get isAlive() { return this.hp > 0; }
  get isTargetable() { return this.hp > 0 && this.state !== 'down'; }

  takeDamage(dmg, knockbackX, attacker) {
    if (this.state === 'down' || !this.isAlive) return;

    const isPlayerInvolved = this.isPlayer || (attacker && attacker.isPlayer);
    const vol = isPlayerInvolved ? 1.0 : 0.4;

    if (attacker && attacker.isPlayer) {
      attacker.lastTarget = this;
    }

    // Блок
    if (this.state === 'block' && Math.sign(knockbackX) !== this.dir) {
      const blockedDmg = Math.max(1, Math.round(dmg * 0.2));
      this.hp = Math.max(0, this.hp - blockedDmg);
      this.x += knockbackX * 0.35;
      return { type: 'blocked', dmg: blockedDmg };
    }

    this.hp = Math.max(0, this.hp - dmg);
    this.x += knockbackX;

    if (!this.isPlayer && attacker && attacker.isAlive) {
      this.aiTarget = attacker;
      this.aiRetargetTimer = 110;
    }

    if (this.hp <= 0) {
      this.state = 'down';
      this.stateTimer = 9999;
      this.vz = 4.5;
      return { type: 'ko' };
    } else if (dmg >= 19 || this.z > 0) {
      this.state = 'down';
      this.stateTimer = 34;
      this.vz = 4.0;
      return { type: 'hurt', dmg };
    } else {
      this.state = 'hurt';
      this.stateTimer = 14;
      return { type: 'hurt', dmg };
    }
  }

  update(fighters, sound, gameEvents) {
    this.animTimer++;

    // Регенерация MP
    if (this.isAlive && this.mp < this.maxMp && this.animTimer % 8 === 0) {
      this.mp = Math.min(this.maxMp, this.mp + 1);
    }

    // Физика прыжка
    if (this.z > 0 || this.vz !== 0) {
      this.z += this.vz;
      this.vz -= 0.45;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = 0;
        if (this.state === 'jump') this.state = 'idle';
      }
    }

    // Таймер состояния
    if (this.stateTimer > 0) {
      this.stateTimer--;
      if (this.stateTimer === 0 && this.isAlive) {
        this.state = this.z > 0 ? 'jump' : 'idle';
        this.hitDealt = false;
      }
    }

    if (!this.isAlive) {
      this.clampPosition();
      return;
    }

    if (this.isPlayer) {
      this.handlePlayerInput(gameEvents, sound);
    } else {
      this.handleAI(fighters, sound);
    }

    // Melee hit check
    if ((this.state === 'punch' || this.state === 'kick') && !this.hitDealt && this.stateTimer >= 6 && this.stateTimer <= 11) {
      this.checkMeleeHit(fighters);
    }

    // Magic projectile
    if (this.state === 'magic' && !this.hitDealt && this.stateTimer === 10) {
      this.spawnMagicProjectile();
      this.hitDealt = true;
    }

    this.clampPosition();
  }

  handlePlayerInput(gameEvents, sound) {
    const busy = ['punch', 'kick', 'magic', 'hurt', 'down'].includes(this.state);
    if (busy) return;

    // Блок
    if (gameEvents.keys['KeyL'] || gameEvents.keys['KeyC']) {
      this.state = 'block';
      return;
    } else if (this.state === 'block') {
      this.state = 'idle';
    }

    // Магия
    if ((gameEvents.keys['KeyU'] || gameEvents.keys['KeyV']) && this.mp >= SPECIAL_COST) {
      this.mp -= SPECIAL_COST;
      this.state = 'magic';
      this.stateTimer = 20;
      this.hitDealt = false;
      sound.cast();
      return;
    }

    // Атака
    if ((gameEvents.justPressed['KeyJ'] || gameEvents.justPressed['KeyZ'])) {
      this.state = this.comboStep === 0 ? 'punch' : 'kick';
      this.comboStep = (this.comboStep + 1) % 2;
      this.stateTimer = 15;
      this.hitDealt = false;
      sound.swing();
      return;
    }

    // Прыжок
    if ((gameEvents.keys['KeyK'] || gameEvents.keys['KeyX']) && this.z === 0) {
      this.vz = 8.2;
      this.state = 'jump';
      sound.jump();
    }

    // Движение
    let dx = 0, dy = 0;
    if (gameEvents.keys['ArrowLeft'] || gameEvents.keys['KeyA']) dx -= 1;
    if (gameEvents.keys['ArrowRight'] || gameEvents.keys['KeyD']) dx += 1;
    if (gameEvents.keys['ArrowUp'] || gameEvents.keys['KeyW']) dy -= 1;
    if (gameEvents.keys['ArrowDown'] || gameEvents.keys['KeyS']) dy += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      this.x += (dx / len) * this.charConfig.speed;
      this.y += (dy / len) * (this.charConfig.speed * 0.72);
      if (dx !== 0) this.dir = Math.sign(dx);
      if (this.z === 0) this.state = 'walk';
    } else if (this.z === 0) {
      this.state = 'idle';
    }
  }

  pickBestTarget(fighters) {
    let candidates = fighters.filter(f => f !== this && f.isTargetable);
    if (candidates.length === 0) {
      candidates = fighters.filter(f => f !== this && f.isAlive);
    }
    if (candidates.length === 0) return null;

    // 45% шанс атаки игрока
    const player = candidates.find(f => f.isPlayer);
    if (player && Math.random() < 0.45) return player;

    // Иначе ближайший
    candidates.sort((a, b) =>
      Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y)
    );
    return candidates[0];
  }

  handleAI(fighters, sound) {
    const busy = ['punch', 'kick', 'magic', 'hurt', 'down'].includes(this.state);
    if (busy) return;

    // Проверка на застревание
    if (Math.hypot(this.x - this.prevX, this.y - this.prevY) < 0.2 && this.state === 'walk') {
      this.aiStuckTimer++;
    } else {
      this.aiStuckTimer = 0;
    }
    this.prevX = this.x;
    this.prevY = this.y;

    // Ретаргет
    if (!this.aiTarget || !this.aiTarget.isTargetable || this.aiRetargetTimer <= 0 || this.aiStuckTimer > 25) {
      this.aiTarget = this.pickBestTarget(fighters);
      this.aiRetargetTimer = 65 + Math.floor(Math.random() * 65);
      this.aiStuckTimer = 0;
    } else {
      this.aiRetargetTimer--;
    }

    const target = this.aiTarget;
    if (!target) { this.state = 'idle'; return; }

    if (this.aiCooldown > 0) { this.aiCooldown--; }

    const dx = target.x - this.x;
    const dy = target.y - this.y;
    const distX = Math.abs(dx);
    const distY = Math.abs(dy);

    if (dx !== 0) this.dir = Math.sign(dx);

    // Магия издалека
    if (this.aiCooldown === 0 && distX > 130 && distX < 380 && distY < 28 &&
        this.mp >= SPECIAL_COST && Math.random() < 0.045) {
      this.mp -= SPECIAL_COST;
      this.state = 'magic';
      this.stateTimer = 20;
      this.hitDealt = false;
      this.aiCooldown = 65;
      sound.cast();
      return;
    }

    // Ближний бой
    if (distX <= 64 && distY <= 24) {
      if (this.aiCooldown === 0) {
        this.state = this.comboStep === 0 ? 'punch' : 'kick';
        this.comboStep = (this.comboStep + 1) % 2;
        this.stateTimer = 15;
        this.hitDealt = false;
        this.aiCooldown = 26 + Math.floor(Math.random() * 20);
        sound.swing();
      } else {
        const strafeY = Math.sin(this.animTimer * 0.08) * (this.charConfig.speed * 0.4);
        this.y += strafeY;
        this.state = 'walk';
      }
      return;
    }

    // Движение к цели
    const stopDist = 46;
    const moveX = distX > stopDist ? Math.sign(dx) * (this.charConfig.speed * 0.85) : 0;
    const moveY = distY > 10 ? Math.sign(dy) * (this.charConfig.speed * 0.7) : 0;
    this.x += moveX;
    this.y += moveY;
    this.state = (moveX !== 0 || moveY !== 0) ? 'walk' : 'idle';
  }

  checkMeleeHit(fighters) {
    const reach = this.state === 'kick' ? 76 : 68;
    const baseDmg = this.state === 'kick' ? 11 : 7;
    const dmg = Math.round(baseDmg * this.charConfig.power);

    for (const other of fighters) {
      if (other === this || !other.isTargetable) continue;
      const ddx = other.x - this.x;
      const ddy = Math.abs(other.y - this.y);
      const ddz = Math.abs(other.z - this.z);

      const inFront = this.dir > 0
        ? (ddx >= -14 && ddx <= reach)
        : (ddx <= 14 && ddx >= -reach);

      if (inFront && ddy <= 28 && ddz <= 40) {
        other.takeDamage(dmg, this.dir * (this.state === 'kick' ? 18 : 11), this);
        this.hitDealt = true;
      }
    }
  }

  spawnMagicProjectile() {
    return {
      x: this.x + this.dir * 34,
      y: this.y,
      z: this.z + 36,
      vx: this.dir * 6.5,
      owner: this,
      dmg: Math.round(16 * this.charConfig.power),
      color: this.charConfig.magicColor,
      type: this.charConfig.magicType,
      life: 90
    };
  }

  clampPosition() {
    this.x = Math.max(ARENA.leftX, Math.min(ARENA.rightX, this.x));
    this.y = Math.max(ARENA.topY, Math.min(ARENA.bottomY, this.y));
  }
}

export { Fighter, STATE_KEYS, ARENA, SPECIAL_COST };
