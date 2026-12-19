/**
 * entities/layered-fighter.js — Слоистый боец для Phaser
 * 
 * Собирает слои (тело, конечности, оружие, FX) в Phaser GameObject.
 * Каждый слой — отдельная текстура, что позволяет менять оружие/анимацию
 * без перерисовки всего спрайта.
 */

var STATE_KEYS = ['idle', 'walk', 'jump', 'punch', 'kick', 'block', 'magic', 'hurt', 'down'];

/**
 * @param {Phaser.Scene} scene — текущая сцена
 * @param {number} x — X позиция
 * @param {number} y — Y позиция
 * @param {Object} charConfig — конфиг персонажа (из JSON)
 * @param {string} [weaponId] — ID оружия (club, mug) или null
 */
function LayeredFighter(scene, x, y, charConfig, weaponId) {
  this.scene = scene;
  this.charConfig = charConfig;
  this.weaponId = weaponId || null;
  
  // Позиция
  this.x = x;
  this.y = y;
  this.z = 0;
  this.dir = 1;
  this.fallAngle = 0;
  this.fallDir = 1;
  
  // Состояние
  this.state = 'idle';
  this.animTimer = 0;
  
  // Слой оружия
  this.weapon = null;
  
  // Текстуры для каждого слоя и состояния
  this.textures = {};
  
  // Контейнер для всех слоёв
  this.container = null;
  
  // HUD
  this.hpBar = null;
  this.mpBar = null;
  this.nameText = null;
  
  // Инициализация текстур
  this._buildTextures();
  // Создание контейнера и HUD
  this._buildContainer();
}

LayeredFighter.prototype._buildTextures = function() {
  var ch = this.charConfig;
  var states = STATE_KEYS;
  var weaponDrawFn = this.weaponId ? window['draw' + this.weaponId.charAt(0).toUpperCase() + this.weaponId.slice(1)] : null;
  
  for (var i = 0; i < states.length; i++) {
    var state = states[i];
    this.textures[state] = {};
    
    // Тело
    var bodyCanvas = createLayerCanvas(drawGoatBody, ch, state, 0, 1);
    var bodyKey = ch.id + '_body_' + state;
    this.scene.textures.addCanvas(bodyKey, bodyCanvas);
    this.textures[state].body = bodyKey;
    
    // Конечности
    var limbsCanvas = createLayerCanvas(drawGoatLimbs, ch, state, 0, 1);
    var limbsKey = ch.id + '_limbs_' + state;
    this.scene.textures.addCanvas(limbsKey, limbsCanvas);
    this.textures[state].limbs = limbsKey;
    
    // Оружие (если есть)
    if (weaponDrawFn) {
      var weaponCanvas = createLayerCanvas(weaponDrawFn, null, null, null, 1);
      var weaponKey = ch.id + '_weapon_' + this.weaponId;
      this.scene.textures.addCanvas(weaponKey, weaponCanvas);
      this.textures[state].weapon = weaponKey;
    }
    
    // FX
    var fxCanvas = createLayerCanvas(drawFX, ch, state, 0, 1);
    var fxKey = ch.id + '_fx_' + state;
    this.scene.textures.addCanvas(fxKey, fxCanvas);
    this.textures[state].fx = fxKey;
  }
};

LayeredFighter.prototype._buildContainer = function() {
  var scene = this.scene;
  var tex = this.textures['idle'];

  // Контейнер для спрайтов — origin (0.5, 0.5) по умолчанию, (0,0) = центр текстуры
  this.container = scene.add.container(this.x, this.y);
  this.container.setDepth(10);

  // Слой тела (нижний) — создаём через scene.add, потом добавляем в контейнер
  this.bodySprite = scene.add.sprite(0, 0, tex.body);
  this.bodySprite.setOrigin(0.5, 0.85);
  this.bodySprite.setDepth(0);
  this.container.add(this.bodySprite);

  // Слой конечностей
  this.limbsSprite = scene.add.sprite(0, 0, tex.limbs);
  this.limbsSprite.setOrigin(0.5, 0.85);
  this.limbsSprite.setDepth(1);
  this.container.add(this.limbsSprite);

  // Слой оружия
  if (tex.weapon) {
    this.weaponSprite = scene.add.sprite(0, 0, tex.weapon);
    this.weaponSprite.setOrigin(0.5, 0.85);
    this.weaponSprite.setDepth(2);
    this.container.add(this.weaponSprite);
  }

  // Слой FX (верхний)
  this.fxSprite = scene.add.sprite(0, 0, tex.fx);
  this.fxSprite.setOrigin(0.5, 0.85);
  this.fxSprite.setDepth(3);
  this.container.add(this.fxSprite);

  // Тень (отдельный спрайт, не вращается)
  this.shadowSprite = null;
  this._buildShadow();

  // HUD — внутри контейнера бойца (0,0) = копыта, голова ≈ y=-90
  this.hpBar = scene.add.graphics();
  this.hpBar.fillStyle(0x4ade80, 1);
  this.hpBar.fillRect(-40, -105, 80, 6);
  this.hpBar.setDepth(10);
  this.container.add(this.hpBar);

  this.mpBar = scene.add.graphics();
  this.mpBar.fillStyle(0x3a86ff, 1);
  this.mpBar.fillRect(-40, -97, 80, 4);
  this.mpBar.setDepth(10);
  this.container.add(this.mpBar);

  this.nameText = scene.add.text(0, -117, this.charConfig.nameKey || this.charConfig.id, {
    fontSize: '14px', fontFamily: 'Courier New', color: '#ffcc33'
  });
  this.nameText.setOrigin(0.5);
  this.nameText.setDepth(10);
  this.container.add(this.nameText);
};

LayeredFighter.prototype._buildShadow = function() {
  var c = document.createElement('canvas');
  c.width = FRAME_SIZE;
  c.height = FRAME_SIZE;
  var ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  // Эллипс на y=124 — при origin (0.5, 0.85) = копыта
  ctx.ellipse(64, 124, 22, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  var shadowKey = this.charConfig.id + '_shadow';
  this.scene.textures.addCanvas(shadowKey, c);

  // Спрайт тени (отдельно от контейнера, чтобы не вращался при падении)
  this.shadowSprite = this.scene.add.sprite(this.x, this.y, shadowKey);
  this.shadowSprite.setOrigin(0.5, 0.85);
  this.shadowSprite.setDepth(0);
};

LayeredFighter.prototype.setState = function(newState) {
  if (this.state === newState) return;
  this.state = newState;
  this._updateSprites();
};

LayeredFighter.prototype.setWeapon = function(weaponId) {
  this.weaponId = weaponId;
  // Пересоздаём текстуры оружия
  if (weaponId) {
    var drawFn = window['draw' + weaponId.charAt(0).toUpperCase() + weaponId.slice(1)];
    if (drawFn) {
      var ch = this.charConfig;
      var states = STATE_KEYS;
      for (var i = 0; i < states.length; i++) {
        var state = states[i];
        var weaponCanvas = createLayerCanvas(drawFn, null, null, null, 1);
        var weaponKey = ch.id + '_weapon_' + weaponId;
        this.scene.textures.addCanvas(weaponKey, weaponCanvas);
        this.textures[state].weapon = weaponKey;
      }
      if (this.weaponSprite) {
        this.weaponSprite.setTexture(this.textures[this.state].weapon);
      }
    }
  }
};

LayeredFighter.prototype._updateSprites = function() {
  var tex = this.textures[this.state];
  if (!tex) return;
  
  this.bodySprite.setTexture(tex.body);
  this.limbsSprite.setTexture(tex.limbs);
  if (tex.fx) this.fxSprite.setTexture(tex.fx);
  if (tex.weapon && this.weaponSprite) this.weaponSprite.setTexture(tex.weapon);
};

LayeredFighter.prototype.update = function(delta) {
  this.animTimer += delta * 0.1;

  // Падение (нокаут)
  if (this.state === 'down') {
    this.fallAngle = Math.min(90, this.fallAngle + delta * 0.15);
  } else {
    this.fallAngle = Math.max(0, this.fallAngle - delta * 0.3);
  }
  var angleRad = this.fallAngle * Math.PI / 180;

  // Обновляем позицию контейнера спрайтов
  this.container.x = this.x;
  this.container.y = this.y - this.z;

  // Вращение при падении
  this.container.setRotation(this.fallDir * angleRad);

  // Обновляем спрайты
  this._updateSprites();

  // Отразить по направлению
  var flipX = this.dir < 0;
  this.bodySprite.setFlipX(flipX);
  this.limbsSprite.setFlipX(flipX);
  if (this.weaponSprite) this.weaponSprite.setFlipX(flipX);
  this.fxSprite.setFlipX(flipX);

  // HP bar (над головой)
  this.hpBar.clear();
  this.hpBar.fillStyle(0x4ade80, 1);
  this.hpBar.fillRect(-40, -105, 80 * 0.8, 6);

  // MP bar
  this.mpBar.clear();
  this.mpBar.fillStyle(0x3a86ff, 1);
  this.mpBar.fillRect(-40, -97, 80 * 0.6, 4);

  // Тень (origin 0.5, 1.0 = ноги, не вращается при падении)
  if (this.shadowSprite) {
    this.shadowSprite.x = this.x;
    this.shadowSprite.y = this.y;
  }
};

LayeredFighter.prototype.destroy = function() {
  if (this.container) {
    this.container.destroy();
  }
  if (this.shadowSprite) {
    var shadowKey = this.charConfig.id + '_shadow';
    this.scene.textures.remove(shadowKey);
    this.shadowSprite.destroy();
  }
};
