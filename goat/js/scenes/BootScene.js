import FighterRig from "../entities/FighterRig.js";
import FighterAnimator from "../animation/FighterAnimator.js";

const SCENE_COLORS = {
  wall: 0x392313,
  wallSeams: 0x25170e,
  floor: 0x65401f,
  floorSeams: 0x4a2d18,
  arenaBorder: 0xd4a45e,
  title: "#f6d69a",
  titleStroke: "#2b1609",
  subtitle: "#d8bd91",
  playerLabel: "#fff0d0",
  dummyLabel: "#dbeafe",
  controls: "#e1bd83",
  prototypeLabel: "#f0d2a0",
  metadataLabel: "#c5a77f"
};

const SCENE_LAYOUT = {
  wallHeight: 0.43,
  arenaTop: 0.49,
  arenaHeight: 0.43,
  wallSeamStart: 42,
  wallSeamStep: 42,
  wallSeamHeight: 4,
  floorSeamStep: 34,
  floorSeamHeight: 2,
  arenaInsetX: 48,
  titleY: 54,
  subtitleY: 94,
  playerX: 0.36,
  dummyX: 0.66,
  fighterY: 0.73,
  fighterLabelY: 0.88,
  cornerPadding: 18,
  cornerLabelY: 16,
  controlsBottomOffset: 24
};

const TEXT_STYLES = {
  corner: {
    fontFamily: "monospace",
    fontSize: "11px",
    color: SCENE_COLORS.prototypeLabel
  },
  metadata: {
    fontFamily: "monospace",
    fontSize: "11px",
    color: SCENE_COLORS.metadataLabel
  },
  title: {
    fontFamily: "monospace",
    fontSize: "30px",
    fontStyle: "bold",
    color: SCENE_COLORS.title,
    stroke: SCENE_COLORS.titleStroke,
    strokeThickness: 6
  },
  subtitle: {
    fontFamily: "monospace",
    fontSize: "14px",
    color: SCENE_COLORS.subtitle
  },
  player: {
    fontFamily: "monospace",
    fontSize: "12px",
    color: SCENE_COLORS.playerLabel
  },
  dummy: {
    fontFamily: "monospace",
    fontSize: "12px",
    color: SCENE_COLORS.dummyLabel
  },
  controls: {
    fontFamily: "monospace",
    fontSize: "12px",
    color: SCENE_COLORS.controls
  }
};

export default class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: "BootScene" });
  }

  create() {
    const { width, height } = this.scale;
    const graphics = this.add.graphics();
    const wallBottom = height * SCENE_LAYOUT.wallHeight;

    graphics.fillStyle(SCENE_COLORS.wall, 1);
    graphics.fillRect(0, 0, width, wallBottom);
    graphics.fillStyle(SCENE_COLORS.wallSeams, 1);
    for (let y = SCENE_LAYOUT.wallSeamStart; y < wallBottom; y += SCENE_LAYOUT.wallSeamStep) {
      graphics.fillRect(0, y, width, SCENE_LAYOUT.wallSeamHeight);
    }

    graphics.fillStyle(SCENE_COLORS.floor, 1);
    graphics.fillRect(0, wallBottom, width, height - wallBottom);
    graphics.fillStyle(SCENE_COLORS.floorSeams, 1);
    for (let y = wallBottom; y < height; y += SCENE_LAYOUT.floorSeamStep) {
      graphics.fillRect(0, y, width, SCENE_LAYOUT.floorSeamHeight);
    }

    graphics.lineStyle(2, SCENE_COLORS.arenaBorder, 0.7);
    graphics.strokeRect(
      SCENE_LAYOUT.arenaInsetX,
      height * SCENE_LAYOUT.arenaTop,
      width - SCENE_LAYOUT.arenaInsetX * 2,
      height * SCENE_LAYOUT.arenaHeight
    );

    this.add.text(
      SCENE_LAYOUT.cornerPadding,
      SCENE_LAYOUT.cornerLabelY,
      "GOAT PROTOTYPE",
      TEXT_STYLES.corner
    ).setOrigin(0, 0);

    this.add.text(
      width - SCENE_LAYOUT.cornerPadding,
      SCENE_LAYOUT.cornerLabelY,
      "v0.1 · ЭТАП 2",
      TEXT_STYLES.metadata
    ).setOrigin(1, 0);

    this.add.text(width / 2, SCENE_LAYOUT.titleY, "TAVERN BRAWL", TEXT_STYLES.title)
      .setOrigin(0.5);

    this.add.text(width / 2, SCENE_LAYOUT.subtitleY,
      "GOAT · FIGHTER ANIMATOR", TEXT_STYLES.subtitle)
      .setOrigin(0.5);

    this.playerRig = new FighterRig(this, {
      x: width * SCENE_LAYOUT.playerX,
      y: height * SCENE_LAYOUT.fighterY
    });
    this.playerRig.setFacing(1).equip("mug");
    this.playerAnimator = new FighterAnimator(this, this.playerRig);

    this.dummyRig = new FighterRig(this, {
      x: width * SCENE_LAYOUT.dummyX,
      y: height * SCENE_LAYOUT.fighterY,
      tint: 0xdbeafe
    });
    this.dummyRig.setFacing(-1).equip("stick");
    this.dummyAnimator = new FighterAnimator(this, this.dummyRig);
    this.dummyAnimator.setMovement(0.7);

    this.add.text(width * SCENE_LAYOUT.playerX, height * SCENE_LAYOUT.fighterLabelY,
      "PLAYER · IDLE", TEXT_STYLES.player).setOrigin(0.5);

    this.add.text(width * SCENE_LAYOUT.dummyX, height * SCENE_LAYOUT.fighterLabelY,
      "DUMMY · WALK CYCLE", TEXT_STYLES.dummy).setOrigin(0.5);

    this.add.text(width / 2, height - SCENE_LAYOUT.controlsBottomOffset,
      "1 Punch · 2 Mae Geri · 3 Hurt · 4 KO · 5 KODEATH · G Recover · U Resurrect · B Block (hold) · J Jump · T Throw · E Drink · F Face · R Reset",
      TEXT_STYLES.controls
    ).setOrigin(0.5);

    this.input.keyboard?.on("keydown-ONE", () => this.playerAnimator.playAttack("punch"));
    this.input.keyboard?.on("keydown-TWO", () => this.playerAnimator.playAttack("kick"));
    this.input.keyboard?.on("keydown-THREE", () => this.playerAnimator.playHurt());
    this.input.keyboard?.on("keydown-FOUR", () => this.playerAnimator.playKnockout({
      hitDirection: Math.sign(this.dummyRig.container.x - this.playerRig.container.x) || 1
    }));
    this.input.keyboard?.on("keydown-FIVE", () => this.playerAnimator.playKoDeath());
    this.input.keyboard?.on("keydown-G", () => this.playerAnimator.playRecover());
    this.input.keyboard?.on("keydown-U", () => this.playerAnimator.playResurrect());
    this.input.keyboard?.on("keydown-B", () => this.playerAnimator.playBlock());
    this.input.keyboard?.on("keyup-B", () => this.playerAnimator.stopBlock());
    this.input.keyboard?.on("keydown-J", () => this.playerAnimator.playJump());
    this.input.keyboard?.on("keydown-T", () => this.playerAnimator.playThrow());
    this.input.keyboard?.on("keydown-E", () => this.playerAnimator.playDrink());
    this.input.keyboard?.on("keydown-F", () => this.playerRig.setFacing(-this.playerRig.facing));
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
