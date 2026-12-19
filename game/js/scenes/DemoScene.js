/**
 * scenes/DemoScene.js — Демо-сцена на Phaser
 * Показывает 6 NPC-бойцов, бесконечная потасовка, респавн через 5 сек
 */

var ARENA = { topY: 235, bottomY: 422, leftX: 40, rightX: 760 };

class DemoScene extends Phaser.Scene {
  constructor() {
    super({ key: 'DemoScene' });
  }

  preload() {
    var fighterIds = ['bogdan', 'anton', 'pavel', 'vladimir', 'andrew', 'alice'];
    for (var i = 0; i < fighterIds.length; i++) {
      this.load.json('fighter-' + fighterIds[i], './assets/chars/' + fighterIds[i] + '.json');
    }
  }

  create() {
    console.log('=== DemoScene.create() START ===');
    document.getElementById('loader') && document.getElementById('loader').classList.add('hidden');

    this.fighterConfigs = [];
    var ids = ['bogdan', 'anton', 'pavel', 'vladimir', 'andrew', 'alice'];
    for (var i = 0; i < ids.length; i++) {
      var data = this.cache.json.get('fighter-' + ids[i]);
      if (data) this.fighterConfigs.push(data);
    }

    console.log('JSON cache:', this.cache.json.getKeys());
    console.log('Loaded', this.fighterConfigs.length, 'fighters');
    if (this.fighterConfigs.length === 0) {
      console.error('NO FIGHTERS LOADED! Check assets/chars/ directory.');
      var errText = this.add.text(400, 225, 'ERROR: No fighters loaded!\nCheck console (F12)', {
        fontSize: '16px', fontFamily: 'Courier New', color: '#ff0000', backgroundColor: '#000000'
      }).setOrigin(0.5);
      return;
    }

    this.buildGoatTextures();

    this.spawnPositions = [
      { x: 140, y: 295 }, { x: 660, y: 295 },
      { x: 250, y: 385 }, { x: 550, y: 385 },
      { x: 400, y: 270 }, { x: 400, y: 405 }
    ];

    this.fighters = [];
    this.projectiles = [];
    this.particles = [];
    this.aleSpawnTimer = 200;

    for (var i = 0; i < this.fighterConfigs.length; i++) {
      var cfg = this.fighterConfigs[i];
      var pos = this.spawnPositions[i];
      var fighter = this.createFighter(cfg, false, pos.x, pos.y);
      fighter.demo = true;
      fighter.downTimer = 0;
      this.fighters.push(fighter);
    }

    this.drawBackground();
    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys('W,A,S,D,J,Z,K,X,L,C,U,V');

    // Тестовый текст чтобы убедиться что рендеринг работает
    var testText = this.add.text(400, 220, 'DEMO RUNNING: ' + this.fighters.length + ' fighters', {
      fontSize: '14px', fontFamily: 'Courier New', color: '#00ff00', backgroundColor: '#00000088'
    }).setOrigin(0.5).setDepth(100);
    this.testText = testText;

    // Тестовый прямоугольник (не в контейнере, чтобы точно был виден)
    var testRect = this.add.graphics();
    testRect.fillStyle(0x00ff00, 0.3);
    testRect.fillRect(375, 200, 50, 50);
    testRect.setDepth(50);
    this.testRect = testRect;

    console.log('=== DemoScene.create() END, fighters:', this.fighters.length);
  }

  buildGoatTextures() {
    var states = ['idle', 'walk', 'jump', 'punch', 'kick', 'block', 'magic', 'hurt', 'down'];
    for (var f = 0; f < this.fighterConfigs.length; f++) {
      var cfg = this.fighterConfigs[f];
      this.goatTextures = this.goatTextures || {};
      this.goatTextures[cfg.id] = {};
      for (var s = 0; s < states.length; s++) {
        var state = states[s];
        var tempCanvas = document.createElement('canvas');
        tempCanvas.width = FRAME_SIZE;
        tempCanvas.height = FRAME_SIZE;
        drawGoat(tempCanvas.getContext('2d'), cfg, state, 0, 1);

        var key = cfg.id + '_' + state;
        if (this.textures.exists(key)) this.textures.remove(key);
        this.textures.addCanvas(key, tempCanvas);
        this.goatTextures[cfg.id][state] = key;
      }
    }
  }

  createFighter(cfg, isPlayer, x, y) {
    var fighter = new Fighter(cfg, isPlayer, x, y);

    var texKey = cfg.id + '_idle';
    fighter.sprite = this.add.sprite(x, y, texKey);
    fighter.sprite.setOrigin(0.5, 1);
    fighter.sprite.setScale(0.75);
    fighter.sprite.setDepth(10);

    fighter.hpBar = this.add.graphics();
    fighter.hpBar.fillStyle(0x4ade80, 1);
    fighter.hpBar.fillRect(-18, -56, 36, 4);
    fighter.hpBar.setDepth(11);

    fighter.mpBar = this.add.graphics();
    fighter.mpBar.fillStyle(0x3a86ff, 1);
    fighter.mpBar.fillRect(-18, -50, 36, 3);
    fighter.mpBar.setDepth(11);

    var name = t('name_' + cfg.id) || cfg.id;
    fighter.nameText = this.add.text(x, -62, name, {
      fontSize: '10px',
      fontFamily: 'Courier New',
      color: isPlayer ? '#ffcc33' : '#f4e8d1'
    }).setOrigin(0.5, 1);
    fighter.nameText.setDepth(11);

    // Добавляем graphics-квадрат для видимости
    fighter.debugRect = this.add.graphics();
    fighter.debugRect.fillStyle(0xff0000, 0.3);
    fighter.debugRect.fillRect(-24, -48, 48, 48);
    fighter.debugRect.setDepth(9);

    return fighter;
  }

  drawBackground() {
    var bg = this.add.graphics();
    bg.fillStyle(0x3b2110, 1);
    bg.fillRect(0, 54, 800, 181);
    bg.fillStyle(0x291509, 1);
    for (var y = 74; y < 235; y += 34) {
      bg.fillRect(0, y, 800, 5);
    }
    for (var y2 = 74; y2 < 235; y2 += 34) {
      var off = (y2 % 68 < 34) ? 0 : 26;
      for (var x2 = off; x2 < 800; x2 += 52) {
        bg.fillRect(x2, y2, 3, 34);
      }
    }
    bg.fillStyle(0x593319, 1);
    bg.fillRect(0, 235, 800, 215);
    bg.fillStyle(0x422410, 1);
    for (var y3 = 235; y3 < 450; y3 += 26) {
      bg.fillRect(0, y3, 800, 3);
      var off2 = (y3 % 52 < 26) ? 0 : 32;
      for (var x3 = off2; x3 < 800; x3 += 64) {
        bg.fillRect(x3, y3, 2, 26);
      }
    }
  }

  getFrameIndex(fighter) {
    var states = ['idle', 'walk', 'jump', 'punch', 'kick', 'block', 'magic', 'hurt', 'down'];
    var base = states.indexOf(fighter.state);
    if (fighter.state === 'walk') {
      base = (Math.floor(fighter.animTimer / 8) % 2 === 0) ? 1 : 0;
    }
    return states[base] || 'idle';
  }

  update(time, delta) {
    var emptyEvents = { keys: {}, justPressed: {}, joystick: { x: 0, y: 0 } };

    // Обновляем тестовый текст
    if (this.testText) {
      var aliveCount = 0;
      for (var ai = 0; ai < this.fighters.length; ai++) {
        if (this.fighters[ai].isAlive) aliveCount++;
      }
      this.testText.setText('ALIVE: ' + aliveCount + '/' + this.fighters.length + ' | Proj: ' + this.projectiles.length + ' | Part: ' + this.particles.length);
    }

    for (var i = 0; i < this.fighters.length; i++) {
      var f = this.fighters[i];
      if (f.demo && f.state === 'down') {
        f.downTimer = (f.downTimer || 0) + (delta / 1000);
        if (f.downTimer >= 5) {
          var pos = this.spawnPositions[this.fighters.indexOf(f)];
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
      f.update(this.fighters, emptyEvents);
    }

    for (var i = this.projectiles.length - 1; i >= 0; i--) {
      var p = this.projectiles[i];
      p.x += p.vx;
      p.life--;

      var hit = false;
      for (var j = 0; j < this.fighters.length; j++) {
        var target = this.fighters[j];
        if (target === p.owner || !target.isAlive) continue;
        if (Math.abs(target.x - p.x) < 32 && Math.abs(target.y - p.y) < 26 &&
            Math.abs(target.z + 35 - p.z) < 40) {
          target.takeDamage(p.dmg, Math.sign(p.vx) * 20, p.owner);
          hit = true;
          break;
        }
      }

      if (hit || p.life <= 0 || p.x < 0 || p.x > 800) {
        this.spawnParticles(p.x, p.y - p.z, p.color, 8);
        this.projectiles.splice(i, 1);
      }
    }

    this.aleSpawnTimer -= (delta / 1000) * 60;
    if (this.aleSpawnTimer <= 0 && this.projectiles.length < 3) {
      this.projectiles.push({
        x: 120 + Math.random() * 560,
        y: 235 + 30 + Math.random() * (422 - 235 - 60),
        type: 'ale',
        life: 600
      });
      this.aleSpawnTimer = 360;
    }

    for (var i = this.projectiles.length - 1; i >= 0; i--) {
      var item = this.projectiles[i];
      if (item.type === 'ale') {
        for (var j = 0; j < this.fighters.length; j++) {
          var f = this.fighters[j];
          if (f.isAlive && Math.abs(f.x - item.x) < 34 && Math.abs(f.y - item.y) < 22) {
            f.hp = Math.min(f.maxHp, f.hp + 35);
            f.mp = Math.min(f.maxMp, f.mp + 40);
            this.spawnParticles(item.x, item.y - 16, '#ffcc33', 10);
            this.projectiles.splice(i, 1);
            break;
          }
        }
      }
    }

    for (var i = this.particles.length - 1; i >= 0; i--) {
      var pt = this.particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.life--;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    this.renderFighters();
    this.renderPickups();
    this.renderProjectiles();
    this.renderParticles();
  }

  renderFighters() {
    var sorted = this.fighters.slice().sort(function(a, b) { return a.y - b.y; });
    for (var i = 0; i < sorted.length; i++) {
      var f = sorted[i];
      var frameState = this.getFrameIndex(f);
      var texKey = f.charConfig.id + '_' + frameState;

      f.sprite.x = f.x;
      f.sprite.y = f.y - f.z;
      f.sprite.setFlipX(f.dir < 0);

      f.hpBar.x = f.x;
      f.hpBar.y = f.y - f.z;
      f.hpBar.clear();
      f.hpBar.fillStyle(0x4ade80, 1);
      var hpW = Math.max(0, (f.hp / f.maxHp) * 36);
      f.hpBar.fillRect(-18, -56, hpW, 4);

      f.mpBar.x = f.x;
      f.mpBar.y = f.y - f.z;
      f.mpBar.clear();
      f.mpBar.fillStyle(0x3a86ff, 1);
      var mpW = Math.max(0, (f.mp / f.maxMp) * 36);
      f.mpBar.fillRect(-18, -50, mpW, 3);

      if (f.nameText) {
        f.nameText.x = f.x;
        f.nameText.y = f.y - f.z - 58;
      }

      if (f.debugRect) {
        f.debugRect.x = f.x;
        f.debugRect.y = f.y - f.z;
      }
    }
  }

  renderPickups() {
    for (var i = 0; i < this.projectiles.length; i++) {
      var item = this.projectiles[i];
      if (item.type === 'ale') {
        if (!item._sprite) {
          // Рисуем кружку эля через graphics
          item._sprite = this.add.graphics();
          item._sprite.fillStyle(0xb5651d, 1);
          item._sprite.fillRect(-10, -15, 20, 18);
          item._sprite.fillStyle(0xfff8e7, 1);
          item._sprite.fillRect(-11, -19, 22, 6);
          item._sprite.fillStyle(0x3a86ff, 1);
          item._sprite.fillRect(-9, -13, 18, 12);
        }
        item._sprite.x = item.x;
        item._sprite.y = item.y;
        item._sprite.setDepth(item.y - 1);
      }
    }
  }

  renderProjectiles() {
    for (var i = 0; i < this.projectiles.length; i++) {
      var p = this.projectiles[i];
      if (p.type === 'ale') continue;
      if (!p._sprite) {
        var color = p.color || '#ff4444';
        p._sprite = this.add.graphics();
        p._sprite.fillStyle(Phaser.Display.Color.HexStringToColor(color).color, 1);
        p._sprite.fillCircle(0, 0, 11);
        p._sprite.setDepth(5);
      }
      p._sprite.x = p.x;
      p._sprite.y = p.y - p.z;
    }
  }

  renderParticles() {
    for (var i = 0; i < this.particles.length; i++) {
      var pt = this.particles[i];
      if (!pt._sprite) {
        var color = pt.color || '#ffaa00';
        pt._sprite = this.add.graphics();
        pt._sprite.fillStyle(Phaser.Display.Color.HexStringToColor(color).color, 1);
        pt._sprite.fillRect(-2, -2, 4, 4);
        pt._sprite.setDepth(15);
      }
      pt._sprite.x = pt.x;
      pt._sprite.y = pt.y;
      pt._sprite.setAlpha(pt.life / 26);
    }
  }

  spawnParticles(x, y, color, count) {
    for (var i = 0; i < count; i++) {
      this.particles.push({
        x: x, y: y,
        vx: (Math.random() - 0.5) * 6,
        vy: (Math.random() - 0.8) * 6,
        color: color,
        life: 16 + Math.random() * 10,
        _sprite: null
      });
    }
  }
}
