/**
 * demo.js — Запускает Phaser с DemoScene
 */

var game;

loadTranslations('./assets/lang/').then(function() {
  applyLang();

  game = new Phaser.Game({
    type: Phaser.AUTO,
    width: 800,
    height: 450,
    parent: 'game-wrapper',
    backgroundColor: '#100b07',
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH
    },
    scene: [DemoScene],
    input: {
      keyboard: true,
      mouse: true,
      touch: true
    }
  });
  console.log('Game created, renderer type:', game.renderer ? game.renderer.type : 'N/A');
}).catch(function(e) {
  console.error('Failed to load translations:', e);
});
