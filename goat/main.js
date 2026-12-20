import BootScene from "./js/scenes/BootScene.js";

const GAME_WIDTH = 960;
const GAME_HEIGHT = 540;

if (!globalThis.Phaser) {
  throw new Error("Phaser не загрузился. Проверьте путь ../game/js/lib/phaser.min.js");
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  parent: "game-container",
  backgroundColor: "#17100b",
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  render: {
    antialias: false,
    pixelArt: true
  },
  scene: [BootScene]
});

export default game;
