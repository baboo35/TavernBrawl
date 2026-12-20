import FighterRig from "../entities/FighterRig.js";

export default class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: "BootScene" });
  }

  create() {
    const { width, height } = this.scale;
    const graphics = this.add.graphics();

    graphics.fillStyle(0x392313, 1);
    graphics.fillRect(0, 0, width, height * 0.43);
    graphics.fillStyle(0x25170e, 1);
    for (let y = 42; y < height * 0.43; y += 42) {
      graphics.fillRect(0, y, width, 4);
    }

    graphics.fillStyle(0x65401f, 1);
    graphics.fillRect(0, height * 0.43, width, height * 0.57);
    graphics.fillStyle(0x4a2d18, 1);
    for (let y = height * 0.43; y < height; y += 34) {
      graphics.fillRect(0, y, width, 2);
    }

    graphics.lineStyle(2, 0xd4a45e, 0.7);
    graphics.strokeRect(48, height * 0.49, width - 96, height * 0.43);

    this.add.text(width / 2, 54, "TAVERN BRAWL", {
      fontFamily: "monospace",
      fontSize: "30px",
      fontStyle: "bold",
      color: "#f6d69a",
      stroke: "#2b1609",
      strokeThickness: 6
    }).setOrigin(0.5);

    this.add.text(width / 2, 94, "GOAT · FIGHTER RIG", {
      fontFamily: "monospace",
      fontSize: "14px",
      color: "#d8bd91"
    }).setOrigin(0.5);

    this.playerRig = new FighterRig(this, {
      x: width * 0.36,
      y: height * 0.73
    });
    this.playerRig.setFacing(1).equip("mug");

    this.dummyRig = new FighterRig(this, {
      x: width * 0.66,
      y: height * 0.73,
      tint: 0xdbeafe
    });
    this.dummyRig.setFacing(-1).equip("stick");

    this.add.text(width * 0.36, height * 0.88, "PLAYER · MUG", {
      fontFamily: "monospace",
      fontSize: "12px",
      color: "#fff0d0"
    }).setOrigin(0.5);

    this.add.text(width * 0.66, height * 0.88, "DUMMY · STICK", {
      fontFamily: "monospace",
      fontSize: "12px",
      color: "#dbeafe"
    }).setOrigin(0.5);

    this.add.text(width / 2, height - 24,
      "Rig hierarchy · hand socket · floor shadow · world transforms",
      {
        fontFamily: "monospace",
        fontSize: "12px",
        color: "#e1bd83"
      }
    ).setOrigin(0.5);
  }
}
