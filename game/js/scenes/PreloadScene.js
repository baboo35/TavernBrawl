/**
 * scenes/PreloadScene.js — Загрузка JSON бойцов + переводов
 * По завершении: launch MenuScene с данными бойцов.
 */

class PreloadScene extends Phaser.Scene {
  constructor() {
    super({ key: 'PreloadScene' });
  }

  preload() {
    console.log('PreloadScene.preload() starting');
    // Прогресс-бар
    var w = this.scale.width;
    var h = this.scale.height;
    var bg = this.add.rectangle(w / 2, h / 2, 220, 20, 0x191007);
    bg.setOrigin(0.5, 0.5);
    bg.setStrokeStyle(2, 0x000000);
    this.progressBar = this.add.rectangle(w / 2 - 108, h / 2, 0, 16, 0xffd98a);
    this.progressBar.setOrigin(0, 0.5);

    this.load.on('progress', function(value) {
      this.progressBar.width = 216 * value;
    }, this);

    this.load.on('filecomplete', function(key) {
      console.log('Preload: loaded', key);
    }, this);

    // Загрузка JSON бойцов
    var fighterIds = ['bogdan', 'anton', 'pavel', 'vladimir', 'andrew', 'alice'];
    for (var i = 0; i < fighterIds.length; i++) {
      this.load.json('fighter-' + fighterIds[i], './assets/chars/' + fighterIds[i] + '.json');
    }

    // Переводы уже загружены через loadTranslations() в main.js
    // Но если нужно подгрузить ещё раз:
    // this.load.json('lang-by', './assets/lang/bel.json');
    // this.load.json('lang-ru', './assets/lang/rus.json');
    // this.load.json('lang-en', './assets/lang/eng.json');
  }

  create() {
    // Собираем конфиги бойцов из кеша
    var fighters = [];
    var ids = ['bogdan', 'anton', 'pavel', 'vladimir', 'andrew', 'alice'];
    for (var i = 0; i < ids.length; i++) {
      var data = this.cache.json.get('fighter-' + ids[i]);
      if (data) fighters.push(data);
    }

    console.log('Preload: ready', fighters.length, 'fighters');

    // Запускаем MenuScene с данными бойцов
    this.scene.start('MenuScene', { fighters: fighters });
    this.scene.stop();
  }
}
