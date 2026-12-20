export default class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: "BootScene" });
  }

  create() {
    const { width, height } = this.scale;
    const graphics = this.add.graphics();

    // Стены таверны.
    graphics.fillStyle(0x392313, 1);
    graphics.fillRect(0, 0, width, height * 0.43);

    graphics.fillStyle(0x25170e, 1);
    for (let y = 42; y < height * 0.43; y += 42) {
      graphics.fillRect(0, y, width, 4);
    }

    // Пол арены.
    graphics.fillStyle(0x65401f, 1);
    graphics.fillRect(0, height * 0.43, width, height * 0.57);

    graphics.fillStyle(0x4a2d18, 1);
    for (let y = height * 0.43; y < height; y += 34) {
      graphics.fillRect(0, y, width, 2);
    }

    // Границы тестовой арены.
    graphics.lineStyle(2, 0xd4a45e, 0.7);
    graphics.strokeRect(48, height * 0.49, width - 96, height * 0.43);

    this.add.text(width / 2, 72, "TAVERN BRAWL", {
      fontFamily: "monospace",
      fontSize: "34px",
      fontStyle: "bold",
      color: "#f6d69a",
      stroke: "#2b1609",
      strokeThickness: 6
    }).setOrigin(0.5);

    this.add.text(width / 2, height * 0.28, "GOAT · FOUNDATION", {
      fontFamily: "monospace",
      fontSize: "16px",
      color: "#d8bd91"
    }).setOrigin(0.5);

    this.add.text(width / 2, height * 0.72,
      "Базовая сцена загружена. Следующий этап — персонажный rig.",
      {
        fontFamily: "monospace",
        fontSize: "16px",
        color: "#fff0d0",
        align: "center",
        wordWrap: { width: width - 140 }
      }
    ).setOrigin(0.5);

    this.add.text(18, height - 18, "GOAT / STEP 02", {
      fontFamily: "monospace",
      fontSize: "11px",
      color: "#e1bd83"
    }).setOrigin(0, 1);
  }
}
