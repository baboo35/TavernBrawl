/**
 * scenes/ResultScene.js — Заглушка. Результат показывается inline в GameScene.
 */

class ResultScene extends Phaser.Scene {
  constructor() {
    super({ key: 'ResultScene' });
  }

  create(data) {
    // Результат обрабатывается в GameScene.showResult()
    this.scene.stop();
  }
}
