/**
 * main.js — Точка входа. Создаёт Phaser.Game и запускает сцену Preload.
 */

var game;

console.log('main.js: starting, Phaser:', typeof Phaser);

// 1. Загрузка переводов
loadTranslations('./assets/lang/').then(function() {
  applyLang();
  console.log('Translations loaded, creating game');

  // 2. Создание Phaser-игры
  game = new Phaser.Game({
    type: Phaser.CANVAS,
    width: 800,
    height: 450,
    parent: 'stage',
    backgroundColor: '#100b07',
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH
    },
    scene: [PreloadScene, MenuScene, GameScene, ResultScene],
    input: {
      keyboard: true,
      mouse: true,
      touch: true
    }
  });
  console.log('Game created:', !!game);
}).catch(function(e) {
  console.error('Failed to load translations:', e);
});
