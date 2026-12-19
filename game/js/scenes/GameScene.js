/**
 * scenes/GameScene.js — Бой: бойцы, снаряды, pickups, HUD, game over
 */

var ARENA = { topY: 235, bottomY: 422, leftX: 40, rightX: 760 };

class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameScene' });
  }

  create(data) {
    // Если данных нет — это первый запуск, просто выходим
    if (!data || !data.fighters || data.fighters.length === 0) return;

    // Скрываем overlay
    document.getElementById('loader').classList.add('hidden');
    document.getElementById('menu').classList.add('hidden');
    document.getElementById('select').classList.add('hidden');
    document.getElementById('result').classList.add('hidden');
    document.getElementById('hud') && document.getElementById('hud').classList.remove('hidden');

    this.fighterConfigs = data.fighters;
    this.selectedFighterId = data.fighterId || 'bogdan';
    this.fighters = [];
    this.projectiles = [];
    this.pickups = [];
    this.particles = [];
    this.score = 0;
    this.koCount = 0;
    this.aleSpawnTimer = 260;
    this.gameRunning = true;
    this.lastTarget = null;

    // Создаём текстуры козлов (9 состояний x 6 бойцов = кэш по fighterId+state)
    this.goatTextures = {};
    this.buildGoatTextures();

    // Спавн-позиции
    var spawnSpots = [
      { x: 140, y: 295 }, { x: 660, y: 295 },
      { x: 250, y: 385 }, { x: 550, y: 385 },
      { x: 400, y: 270 }, { x: 400, y: 405 }
    ];

    // Игрок
    var selectedId = this.selectedFighterId;
    var playerCfg = this.fighterConfigs.find(function(c) { return c.id === selectedId; }) || this.fighterConfigs[0];
    this.fighters.push(this.createFighter(playerCfg, true, spawnSpots[0].x, spawnSpots[0].y));

    // Враги
    var others = this.fighterConfigs.filter(function(c) { return c.id !== selectedId; });
    for (var i = 0; i < others.length; i++) {
      var spot = spawnSpots[i + 1];
      if (spot) {
        this.fighters.push(this.createFighter(others[i], false, spot.x, spot.y));
      }
    }

    // Стартовые кружки эля
    this.pickups.push({ x: 240, y: 335, type: 'ale' });
    this.pickups.push({ x: 560, y: 335, type: 'ale' });

    // Рисуем фон
    this.drawBackground();

    // Клавиатура
    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys('W,A,S,D,J,Z,K,X,L,C,U,V');
  }

  buildGoatTextures() {
    var states = ['idle', 'walk', 'jump', 'punch', 'kick', 'block', 'magic', 'hurt', 'down'];
    for (var f = 0; f < this.fighterConfigs.length; f++) {
      var cfg = this.fighterConfigs[f];
      this.goatTextures[cfg.id] = {};
      for (var s = 0; s < states.length; s++) {
        var state = states[s];
        var tempCanvas = document.createElement('canvas');
        tempCanvas.width = FRAME_SIZE;
        tempCanvas.height = FRAME_SIZE;
        drawGoat(tempCanvas.getContext('2d'), cfg, state, 0, 1);

        var key = cfg.id + '_' + state;
        // Генерируем текстуру из canvas — работает и в Canvas, и в WebGL режимах
        var g = this.add.graphics();
        g.draw(tempCanvas, 0, 0);
        g.generateTexture(key, FRAME_SIZE, FRAME_SIZE);
        g.destroy();
        this.goatTextures[cfg.id][state] = key;
      }
    }
  }

  createFighter(cfg, isPlayer, x, y) {
    var fighter = new Fighter(cfg, isPlayer, x, y);

    // Козёл рисуется через Graphics каждый кадр
    var goatGraphics = this.add.graphics();
    goatGraphics.setDepth(fighter.y);
    fighter.sprite = goatGraphics;

    // HP bar (Phaser Graphics)
    var hpBg = this.add.graphics();
    hpBg.fillStyle(0x2b0909, 1);
    hpBg.fillRect(-18, -56, 36, 4);
    fighter.hpBar = this.add.graphics();
    fighter.hpBar.fillStyle(0x4ade80, 1);
    fighter.hpBar.fillRect(-18, -56, 36, 4);

    // MP bar
    var mpBg = this.add.graphics();
    mpBg.fillStyle(0x0d213b, 1);
    mpBg.fillRect(-18, -50, 36, 3);
    fighter.mpBar = this.add.graphics();
    fighter.mpBar.fillStyle(0x3a86ff, 1);
    fighter.mpBar.fillRect(-18, -50, 36, 3);

    // Имя
    var name = t('name_' + cfg.id) || cfg.id;
    fighter.nameText = this.add.text(x, -62, name, {
      fontSize: '10px',
      fontFamily: 'Courier New',
      color: isPlayer ? '#ffcc33' : '#f4e8d1'
    }).setOrigin(0.5, 1);

    fighter.container = this.add.container(x, y, [goatGraphics, fighter.hpBar, fighter.mpBar, fighter.nameText, hpBg, mpBg]);
    fighter.container.setDepth(fighter.y);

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
    if (!this.gameRunning) return;

    // Собираем gameEvents из Phaser input
    var keys = {};
    var justPressed = {};
    if (this.cursors.left.isDown) keys['KeyA'] = true;
    if (this.cursors.right.isDown) keys['KeyD'] = true;
    if (this.cursors.up.isDown) keys['KeyW'] = true;
    if (this.cursors.down.isDown) keys['KeyS'] = true;
    if (this.wasd.W.isDown) keys['KeyW'] = true;
    if (this.wasd.A.isDown) keys['KeyA'] = true;
    if (this.wasd.S.isDown) keys['KeyS'] = true;
    if (this.wasd.D.isDown) keys['KeyD'] = true;
    if (this.wasd.J.isDown) keys['KeyJ'] = true;
    if (this.wasd.Z.isDown) keys['KeyZ'] = true;
    if (this.wasd.K.isDown) keys['KeyK'] = true;
    if (this.wasd.X.isDown) keys['KeyX'] = true;
    if (this.wasd.L.isDown) keys['KeyL'] = true;
    if (this.wasd.C.isDown) keys['KeyC'] = true;
    if (this.wasd.U.isDown) keys['KeyU'] = true;
    if (this.wasd.V.isDown) keys['KeyV'] = true;

    // Just pressed
    if (this.wasd.J.isDown && !this.wasd.J._prev) justPressed['KeyJ'] = true;
    if (this.wasd.Z.isDown && !this.wasd.Z._prev) justPressed['KeyZ'] = true;
    this.wasd.J._prev = this.wasd.J.isDown;
    this.wasd.Z._prev = this.wasd.Z.isDown;

    var gameEvents = { keys: keys, justPressed: justPressed };

    // Обновляем бойцов
    for (var i = 0; i < this.fighters.length; i++) {
      this.fighters[i].update(this.fighters, gameEvents);
    }

    // Обновляем снаряды
    for (var i = this.projectiles.length - 1; i >= 0; i--) {
      var p = this.projectiles[i];
      p.x += p.vx;
      p.life--;

      var hit = false;
      for (var j = 0; j < this.fighters.length; j++) {
        var target = this.fighters[j];
        if (hit || target === p.owner || !target.isTargetable) continue;
        if (Math.abs(target.x - p.x) < 32 && Math.abs(target.y - p.y) < 26 &&
            Math.abs((target.z + 35) - p.z) < 40) {
          target.takeDamage(p.dmg, Math.sign(p.vx) * 20, p.owner);
          hit = true;
        }
      }

      if (hit || p.life <= 0 || p.x < 0 || p.x > 800) {
        if (hit) this.spawnParticles(p.x, p.y - p.z, p.color, 8);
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
    for (var i = this.pickups.length - 1; i >= 0; i--) {
      var item = this.pickups[i];
      var picker = null;
      for (var j = 0; j < this.fighters.length; j++) {
        var f = this.fighters[j];
        if (f.isAlive && Math.abs(f.x - item.x) < 34 && Math.abs(f.y - item.y) < 22) {
          picker = f;
          break;
        }
      }
      if (picker) {
        picker.hp = Math.min(picker.maxHp, picker.hp + 35);
        picker.mp = Math.min(picker.maxMp, picker.mp + 40);
        if (picker.isPlayer) {
          this.score += 50;
        }
        this.spawnParticles(item.x, item.y - 16, '#ffcc33', 10);
        this.pickups.splice(i, 1);
      }
    }

    // Частицы
    for (var i = this.particles.length - 1; i >= 0; i--) {
      var pt = this.particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.life--;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    // Рендер
    this.renderFighters();
    this.renderPickups();
    this.renderProjectiles();
    this.renderParticles();
    this.updateHUD();

    // Проверка конца игры
    this.checkGameOver();
  }

  renderFighters() {
    // Сортировка по Y (глубина)
    var sorted = this.fighters.slice().sort(function(a, b) { return a.y - b.y; });
    for (var i = 0; i < sorted.length; i++) {
      var f = sorted[i];
      var frameState = this.getFrameIndex(f);
      var dir = f.dir;

      // Позиция контейнера
      f.container.x = f.x;
      f.container.y = f.y - f.z;
      f.container.setDepth(f.y);

      // Рисуем козла через Graphics
      var goat = f.sprite;
      if (goat) {
        goat.clear();
        goat.save();
        goat.translate(f.x, f.y - f.z);
        goat.scale(dir, 1);
        goat.translate(-64, -64);
        // Рисуем козла на временный canvas
        var tempC = document.createElement('canvas');
        tempC.width = FRAME_SIZE;
        tempC.height = FRAME_SIZE;
        drawGoat(tempC.getContext('2d'), f.charConfig, frameState, f.animTimer, 1);
        goat.draw(tempC, 0, 0);
        goat.restore();
      }

      // HP/MP bars
      if (f.hpBar) {
        f.hpBar.clear();
        f.hpBar.fillStyle(0x4ade80, 1);
        var hpW = Math.max(0, (f.hp / f.maxHp) * 36);
        f.hpBar.fillRect(-18, -56, hpW, 4);
        f.hpBar.x = f.x;
        f.hpBar.y = f.y - f.z;

        f.mpBar.clear();
        f.mpBar.fillStyle(0x3a86ff, 1);
        var mpW = Math.max(0, (f.mp / f.maxMp) * 36);
        f.mpBar.fillRect(-18, -50, mpW, 3);
        f.mpBar.x = f.x;
        f.mpBar.y = f.y - f.z;

        if (f.nameText) {
          f.nameText.x = f.x;
          f.nameText.y = f.y - f.z - 58;
        }
      }
    }
  }

  renderPickups() {
    if (!this._aleTexture) {
      var c = document.createElement('canvas');
      c.width = 20; c.height = 24;
      drawAleMug(c.getContext('2d'), 10, 12);
      this.textures.addCanvas('ale_pickup', c);
      this._aleTexture = 'ale_pickup';
    }
    for (var i = 0; i < this.pickups.length; i++) {
      var item = this.pickups[i];
      if (!item._sprite) {
        item._sprite = this.add.sprite(0, 0, this._aleTexture);
        item._sprite.setScale(0.6);
      }
      item._sprite.x = item.x;
      item._sprite.y = item.y;
      item._sprite.setDepth(item.y - 1);
    }
  }

  renderProjectiles() {
    for (var i = 0; i < this.projectiles.length; i++) {
      var p = this.projectiles[i];
      if (!p._sprite) {
        p._sprite = this.add.circle(0, 0, 11, 0xffffff);
        p._sprite.setDepth(5);
      }
      p._sprite.x = p.x;
      p._sprite.y = p.y - p.z;
      p._sprite.setFillStyle(Phaser.Display.Color.HexStringToColor(p.color).color);
    }
  }

  renderParticles() {
    for (var i = 0; i < this.particles.length; i++) {
      var pt = this.particles[i];
      if (!pt._sprite) {
        pt._sprite = this.add.rectangle(0, 0, 4, 4, 0xffffff);
        pt._sprite.setDepth(15);
      }
      pt._sprite.x = pt.x;
      pt._sprite.y = pt.y;
      pt._sprite.setFillStyle(Phaser.Display.Color.HexStringToColor(pt.color).color);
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

  updateHUD() {
    var player = this.fighters.find(function(f) { return f.isPlayer; });
    if (!player) return;

    var aliveCount = this.fighters.filter(function(f) { return f.isAlive; }).length;
    var hudSurv = document.getElementById('hud-surv');
    var hudKos = document.getElementById('hud-kos');
    var hudScore = document.getElementById('hud-score');
    if (hudSurv) hudSurv.textContent = t('hud_survivors', { n: aliveCount });
    if (hudKos) hudKos.textContent = t('hud_kos', { n: this.koCount });
    if (hudScore) hudScore.textContent = t('hud_score', { n: this.score });

    // HP/MP bars in HTML HUD
    var p1Hp = document.getElementById('p1-hp');
    var p1Mp = document.getElementById('p1-mp');
    var p1Name = document.getElementById('p1-name');
    if (p1Hp) p1Hp.style.width = Math.max(0, (player.hp / player.maxHp) * 100) + '%';
    if (p1Mp) p1Mp.style.width = Math.max(0, (player.mp / player.maxMp) * 100) + '%';
    if (p1Name) p1Name.textContent = t('name_' + player.charConfig.id);
  }

  checkGameOver() {
    var player = this.fighters.find(function(f) { return f.isPlayer; });
    var aliveEnemies = this.fighters.filter(function(f) { return !f.isPlayer && f.isAlive; });

    if (!player || !player.isAlive) {
      this.gameRunning = false;
      var winner = aliveEnemies[0];
      this.gameOverState = {
        win: false,
        winnerId: winner ? winner.charConfig.id : null,
        ko: this.koCount,
        score: this.score
      };
      this.showResult();
    } else if (aliveEnemies.length === 0) {
      this.gameRunning = false;
      this.score += 300;
      this.gameOverState = {
        win: true,
        playerId: player.charConfig.id,
        ko: this.koCount,
        score: this.score
      };
      this.showResult();
    }
  }

  showResult() {
    document.getElementById('select').classList.add('hidden');
    document.getElementById('result').classList.remove('hidden');

    var titleEl = document.getElementById('result-title');
    var winnerEl = document.getElementById('result-winner');
    if (this.gameOverState.win) {
      titleEl.textContent = t('result_win');
      winnerEl.textContent = t('result_winner', { name: t('name_' + this.gameOverState.playerId) });
    } else {
      titleEl.textContent = t('result_lose');
      winnerEl.textContent = t('result_winner', { name: t('name_' + (this.gameOverState.winnerId || '')) });
    }

    // Кнопки
    document.getElementById('btn-again').onclick = this.onRematch.bind(this);
    document.getElementById('btn-change').onclick = this.onChangeFighter.bind(this);
    document.getElementById('btn-menu').onclick = this.onMenu.bind(this);
  }

  onRematch() {
    // Очистка старых объектов
    this.projectiles = [];
    this.pickups = [];
    this.particles = [];
    this.score = 0;
    this.koCount = 0;
    this.gameRunning = true;

    // Пересоздаём бойцов
    this.fighters = [];
    var spawnSpots = [
      { x: 140, y: 295 }, { x: 660, y: 295 },
      { x: 250, y: 385 }, { x: 550, y: 385 },
      { x: 400, y: 270 }, { x: 400, y: 405 }
    ];
    var selectedId = this.selectedFighterId;
    var playerCfg = this.fighterConfigs.find(function(c) { return c.id === selectedId; }) || this.fighterConfigs[0];
    this.fighters.push(this.createFighter(playerCfg, true, spawnSpots[0].x, spawnSpots[0].y));
    var others = this.fighterConfigs.filter(function(c) { return c.id !== selectedId; });
    for (var i = 0; i < others.length; i++) {
      var spot = spawnSpots[i + 1];
      if (spot) this.fighters.push(this.createFighter(others[i], false, spot.x, spot.y));
    }
    this.pickups.push({ x: 240, y: 335, type: 'ale' });
    this.pickups.push({ x: 560, y: 335, type: 'ale' });

    document.getElementById('result').classList.add('hidden');
  }

  onChangeFighter() {
    this.scene.stop('GameScene');
    document.getElementById('result').classList.add('hidden');
    document.getElementById('select').classList.remove('hidden');
    var menuScene = this.scene.get('MenuScene');
    if (menuScene) {
      menuScene.scene.start('MenuScene', { fighters: this.fighterConfigs });
    }
  }

  onMenu() {
    this.scene.stop('GameScene');
    document.getElementById('result').classList.add('hidden');
    document.getElementById('select').classList.add('hidden');
    document.getElementById('menu').classList.remove('hidden');
  }
}
