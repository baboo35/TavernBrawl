import FighterRig from "../entities/FighterRig.js";
import FighterAnimator from "../animation/FighterAnimator.js";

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

    this.add.text(width / 2, 94, "GOAT · FIGHTER ANIMATOR", {
      fontFamily: "monospace",
      fontSize: "14px",
      color: "#d8bd91"
    }).setOrigin(0.5);

    this.playerRig = new FighterRig(this, {
      x: width * 0.36,
      y: height * 0.73
    });
    this.playerRig.setFacing(1).equip("mug");
    this.playerAnimator = new FighterAnimator(this, this.playerRig);

    this.dummyRig = new FighterRig(this, {
      x: width * 0.66,
      y: height * 0.73,
      tint: 0xdbeafe
    });
    this.dummyRig.setFacing(-1).equip("stick");
    this.dummyAnimator = new FighterAnimator(this, this.dummyRig);
    this.dummyAnimator.setMovement(0.7);

    this.add.text(width * 0.36, height * 0.88, "PLAYER · IDLE", {
      fontFamily: "monospace",
      fontSize: "12px",
      color: "#fff0d0"
    }).setOrigin(0.5);

    this.add.text(width * 0.66, height * 0.88, "DUMMY · WALK CYCLE", {
      fontFamily: "monospace",
      fontSize: "12px",
      color: "#dbeafe"
    }).setOrigin(0.5);

    this.add.text(width / 2, height - 24,
      "1 Punch · 2 Mae Geri · 3 Hurt · 4 KO · 5 KODEATH · B Block (hold) · J Jump · R Reset",
      {
        fontFamily: "monospace",
        fontSize: "12px",
        color: "#e1bd83"
      }
    ).setOrigin(0.5);

    this.input.keyboard?.on("keydown-ONE", () => this.playerAnimator.playAttack("punch"));
    this.input.keyboard?.on("keydown-TWO", () => this.playerAnimator.playAttack("kick"));
    this.input.keyboard?.on("keydown-THREE", () => this.playerAnimator.playHurt());
    this.input.keyboard?.on("keydown-FOUR", () => this.playerAnimator.playKnockout());
    this.input.keyboard?.on("keydown-FIVE", () => this.playerAnimator.playKoDeath());
    this.input.keyboard?.on("keydown-B", () => this.playerAnimator.playBlock());
    this.input.keyboard?.on("keyup-B", () => this.playerAnimator.stopBlock());
    this.input.keyboard?.on("keydown-J", () => this.playerAnimator.playJump());
    this.input.keyboard?.on("keydown-R", () => this.playerAnimator.reset());
    this.events.once("shutdown", this.cleanup, this);
    this.events.once("destroy", this.cleanup, this);
  }

  update(_time, delta) {
    this.playerAnimator?.update(delta);
    this.dummyAnimator?.update(delta);
  }

  cleanup() {
    if (this.cleanedUp) return;
    this.cleanedUp = true;
    this.playerAnimator?.destroy();
    this.dummyAnimator?.destroy();
    this.playerRig?.destroy();
    this.dummyRig?.destroy();
  }
}
