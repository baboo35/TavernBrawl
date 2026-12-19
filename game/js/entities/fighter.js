/**
 * entities/fighter.js — Сущность бойца (адаптирована для Phaser)
 * Класс Fighter без Phaser-зависимостей — чистая логика.
 * В GameScene создаётся Phaser.GameObjects.Container с sprite + HUD.
 */

var STATE_KEYS = ['idle', 'walk', 'jump', 'punch', 'kick', 'block', 'magic', 'hurt', 'down'];
var GRAVITY = 880;
var ARENA = { topY: 235, bottomY: 422, leftX: 40, rightX: 760 };
var SPECIAL_COST = 35;

function Fighter(cfg, isPlayer, x, y) {
  this.charConfig = cfg;
  this.isPlayer = isPlayer;
  this.x = x;
  this.y = y;
  this.z = 0;
  this.vz = 0;
  this.dir = (x < 400) ? 1 : -1;

  this.hp = cfg.maxHp;
  this.maxHp = cfg.maxHp;
  this.mp = cfg.maxMp;
  this.maxMp = cfg.maxMp;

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

  // Phaser-объекты (заполняются в GameScene)
  this.container = null;
  this.sprite = null;
  this.hpBar = null;
  this.mpBar = null;
  this.nameText = null;
}

Object.defineProperty(Fighter.prototype, 'isAlive', { get: function() { return this.hp > 0; } });
Object.defineProperty(Fighter.prototype, 'isTargetable', { get: function() { return this.hp > 0 && this.state !== 'down'; } });

Fighter.prototype.takeDamage = function(dmg, knockbackX, attacker) {
  if (this.state === 'down' || !this.isAlive) return;

  if (attacker && attacker.isPlayer) {
    attacker.lastTarget = this;
  }

  // Блок
  if (this.state === 'block' && Math.sign(knockbackX) !== this.dir) {
    var blockedDmg = Math.max(1, Math.round(dmg * 0.2));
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
    return { type: 'hurt', dmg: dmg };
  } else {
    this.state = 'hurt';
    this.stateTimer = 14;
    return { type: 'hurt', dmg: dmg };
  }
};

Fighter.prototype.update = function(fighters, gameEvents) {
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
      this.state = (this.z > 0) ? 'jump' : 'idle';
      this.hitDealt = false;
    }
  }

  if (!this.isAlive) {
    this.clampPosition();
    return;
  }

  if (this.isPlayer) {
    this.handlePlayerInput(gameEvents);
  } else {
    this.handleAI(fighters);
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
};

Fighter.prototype.handlePlayerInput = function(gameEvents) {
  var busy = ['punch', 'kick', 'magic', 'hurt', 'down'].indexOf(this.state) !== -1;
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
    return;
  }

  // Атака
  if ((gameEvents.justPressed['KeyJ'] || gameEvents.justPressed['KeyZ'])) {
    this.state = (this.comboStep === 0) ? 'punch' : 'kick';
    this.comboStep = (this.comboStep + 1) % 2;
    this.stateTimer = 15;
    this.hitDealt = false;
    return;
  }

  // Прыжок
  if ((gameEvents.keys['KeyK'] || gameEvents.keys['KeyX']) && this.z === 0) {
    this.vz = 8.2;
    this.state = 'jump';
  }

  // Движение
  var dx = 0, dy = 0;
  if (gameEvents.keys['ArrowLeft'] || gameEvents.keys['KeyA']) dx -= 1;
  if (gameEvents.keys['ArrowRight'] || gameEvents.keys['KeyD']) dx += 1;
  if (gameEvents.keys['ArrowUp'] || gameEvents.keys['KeyW']) dy -= 1;
  if (gameEvents.keys['ArrowDown'] || gameEvents.keys['KeyS']) dy += 1;

  if (dx !== 0 || dy !== 0) {
    var len = Math.sqrt(dx * dx + dy * dy);
    this.x += (dx / len) * this.charConfig.speed;
    this.y += (dy / len) * (this.charConfig.speed * 0.72);
    if (dx !== 0) this.dir = Math.sign(dx);
    if (this.z === 0) this.state = 'walk';
  } else if (this.z === 0) {
    this.state = 'idle';
  }
};

Fighter.prototype.pickBestTarget = function(fighters) {
  var candidates = fighters.filter(function(f) { return f !== this && f.isTargetable; }.bind(this));
  if (candidates.length === 0) {
    candidates = fighters.filter(function(f) { return f !== this && f.isAlive; }.bind(this));
  }
  if (candidates.length === 0) return null;

  var player = candidates.find(function(f) { return f.isPlayer; });
  if (player && Math.random() < 0.45) return player;

  candidates.sort(function(a, b) {
    return Math.sqrt((a.x - this.x) ** 2 + (a.y - this.y) ** 2) -
           Math.sqrt((b.x - this.x) ** 2 + (b.y - this.y) ** 2);
  }.bind(this));
  return candidates[0];
};

Fighter.prototype.handleAI = function(fighters) {
  var busy = ['punch', 'kick', 'magic', 'hurt', 'down'].indexOf(this.state) !== -1;
  if (busy) return;

  // Проверка на застревание
  if (Math.sqrt((this.x - this.prevX) ** 2 + (this.y - this.prevY) ** 2) < 0.2 && this.state === 'walk') {
    this.aiStuckTimer++;
  } else {
    this.aiStuckTimer = 0;
  }
  this.prevX = this.x;
  this.prevY = this.y;

  if (!this.aiTarget || !this.aiTarget.isTargetable || this.aiRetargetTimer <= 0 || this.aiStuckTimer > 25) {
    this.aiTarget = this.pickBestTarget(fighters);
    this.aiRetargetTimer = 65 + Math.floor(Math.random() * 65);
    this.aiStuckTimer = 0;
  } else {
    this.aiRetargetTimer--;
  }

  var target = this.aiTarget;
  if (!target) { this.state = 'idle'; return; }

  if (this.aiCooldown > 0) { this.aiCooldown--; }

  var dx = target.x - this.x;
  var dy = target.y - this.y;
  var distX = Math.abs(dx);
  var distY = Math.abs(dy);

  if (dx !== 0) this.dir = Math.sign(dx);

  // Магия издалека
  if (this.aiCooldown === 0 && distX > 130 && distX < 380 && distY < 28 &&
      this.mp >= SPECIAL_COST && Math.random() < 0.045) {
    this.mp -= SPECIAL_COST;
    this.state = 'magic';
    this.stateTimer = 20;
    this.hitDealt = false;
    this.aiCooldown = 65;
    return;
  }

  // Ближний бой
  if (distX <= 64 && distY <= 24) {
    if (this.aiCooldown === 0) {
      this.state = (this.comboStep === 0) ? 'punch' : 'kick';
      this.comboStep = (this.comboStep + 1) % 2;
      this.stateTimer = 15;
      this.hitDealt = false;
      this.aiCooldown = 26 + Math.floor(Math.random() * 20);
    } else {
      var strafeY = Math.sin(this.animTimer * 0.08) * (this.charConfig.speed * 0.4);
      this.y += strafeY;
      this.state = 'walk';
    }
    return;
  }

  // Движение к цели
  var stopDist = 46;
  var moveX = (distX > stopDist) ? Math.sign(dx) * (this.charConfig.speed * 0.85) : 0;
  var moveY = (distY > 10) ? Math.sign(dy) * (this.charConfig.speed * 0.7) : 0;
  this.x += moveX;
  this.y += moveY;
  this.state = (moveX !== 0 || moveY !== 0) ? 'walk' : 'idle';
};

Fighter.prototype.checkMeleeHit = function(fighters) {
  var reach = (this.state === 'kick') ? 76 : 68;
  var baseDmg = (this.state === 'kick') ? 11 : 7;
  var dmg = Math.round(baseDmg * this.charConfig.power);

  for (var i = 0; i < fighters.length; i++) {
    var other = fighters[i];
    if (other === this || !other.isTargetable) continue;
    var ddx = other.x - this.x;
    var ddy = Math.abs(other.y - this.y);
    var ddz = Math.abs(other.z - this.z);

    var inFront = (this.dir > 0)
      ? (ddx >= -14 && ddx <= reach)
      : (ddx <= 14 && ddx >= -reach);

    if (inFront && ddy <= 28 && ddz <= 40) {
      other.takeDamage(dmg, this.dir * ((this.state === 'kick') ? 18 : 11), this);
      this.hitDealt = true;
    }
  }
};

Fighter.prototype.spawnMagicProjectile = function() {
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
};

Fighter.prototype.clampPosition = function() {
  this.x = Math.max(ARENA.leftX, Math.min(ARENA.rightX, this.x));
  this.y = Math.max(ARENA.topY, Math.min(ARENA.bottomY, this.y));
};


