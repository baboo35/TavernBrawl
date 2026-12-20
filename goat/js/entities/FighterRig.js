const RIG_COLORS = {
  torsoLight: RIG_COLORS.torsoLight,
  torsoDark: RIG_COLORS.torsoDark,
  horn: RIG_COLORS.horn,
  head: RIG_COLORS.head,
  muzzle: RIG_COLORS.muzzle,
  beard: RIG_COLORS.beard,
  eye: RIG_COLORS.eye,
  armHoof: RIG_COLORS.armHoof,
  legLight: RIG_COLORS.legLight,
  legHoof: RIG_COLORS.legHoof,
  mugMetal: RIG_COLORS.mugMetal,
  mugBeer: RIG_COLORS.mugBeer,
  mugFoam: RIG_COLORS.mugFoam,
  stickWood: RIG_COLORS.stickWood,
  stickGrip: RIG_COLORS.stickGrip,
  shadow: 0x160b05
};

const RIG_SHADOW = {
  width: 64,
  height: 18,
  alpha: 0.42,
  maxJumpHeight: 320,
  minimumScale: 0.55
};

const TEXTURE_KEYS = {
  torso: "goat-rig-torso",
  head: "goat-rig-head",
  arm: "goat-rig-arm",
  leg: "goat-rig-leg",
  mug: "goat-rig-mug",
  stick: "goat-rig-stick"
};

const PART_LAYOUT = {
  backLeg: { x: -6, y: -32, originX: 0.5, originY: 0.12, texture: TEXTURE_KEYS.leg },
  backArm: { x: -7, y: -70, originX: 0.5, originY: 0.14, texture: TEXTURE_KEYS.arm },
  torso: { x: 0, y: -54, originX: 0.5, originY: 0.5, texture: TEXTURE_KEYS.torso },
  head: { x: 3, y: -88, originX: 0.45, originY: 0.78, texture: TEXTURE_KEYS.head },
  frontLeg: { x: 7, y: -32, originX: 0.5, originY: 0.12, texture: TEXTURE_KEYS.leg },
  frontArm: { x: 9, y: -70, originX: 0.5, originY: 0.14, texture: TEXTURE_KEYS.arm }
};

const ARM_LENGTH = 26;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/**
 * Visual skeleton for a goat fighter.
 * The root is positioned on the arena floor; jump height only offsets the rig.
 */
export default class FighterRig {
  constructor(scene, { x = 0, y = 0, tint = null } = {}) {
    this.scene = scene;
    this.floorX = x;
    this.floorY = y;
    this.jumpHeight = 0;
    this.facing = 1;
    this.weapon = null;

    this.#buildTextures();

    this.container = scene.add.container(x, y);
    this.shadow = scene.add.ellipse(
      0, 0, RIG_SHADOW.width, RIG_SHADOW.height,
      RIG_COLORS.shadow, RIG_SHADOW.alpha
    );
    this.rig = scene.add.container(0, 0);
    this.body = scene.add.container(0, 0);
    this.parts = {};

    for (const [name, config] of Object.entries(PART_LAYOUT)) {
      const part = scene.add.image(config.x, config.y, config.texture)
        .setOrigin(config.originX, config.originY);
      if (tint !== null) part.setTint(tint);
      this.parts[name] = part;
    }

    this.body.add([
      this.parts.backLeg,
      this.parts.backArm,
      this.parts.torso,
      this.parts.head,
      this.parts.frontLeg,
      this.parts.frontArm
    ]);

    // Socket находится в rig, но вне body: оружие не влияет на bounds тела.
    this.handSocket = scene.add.container(0, 0);
    this.rig.add([this.body, this.handSocket]);
    this.container.add([this.shadow, this.rig]);

    this.syncHandSocket();
    this.setJumpHeight(0);
  }

  #buildTextures() {
    const { textures } = this.scene;
    if (textures.exists(TEXTURE_KEYS.torso)) return;

    const graphics = this.scene.make.graphics({ x: 0, y: 0, add: false });
    const bake = (key, width, height, draw) => {
      graphics.clear();
      draw(graphics);
      graphics.generateTexture(key, width, height);
    };

    bake(TEXTURE_KEYS.torso, 38, 50, (g) => {
      g.fillStyle(RIG_COLORS.torsoLight, 1);
      g.fillRoundedRect(2, 2, 34, 46, 12);
      g.fillStyle(RIG_COLORS.torsoDark, 1);
      g.fillRoundedRect(4, 10, 30, 32, 8);
      g.fillStyle(RIG_COLORS.torsoLight, 1);
      g.fillRect(14, 10, 10, 32);
    });

    bake(TEXTURE_KEYS.head, 42, 38, (g) => {
      g.fillStyle(RIG_COLORS.horn, 1);
      g.fillRoundedRect(7, 0, 6, 14, 3);
      g.fillRoundedRect(17, 1, 6, 14, 3);
      g.fillStyle(RIG_COLORS.head, 1);
      g.fillRoundedRect(4, 11, 32, 20, 8);
      g.fillStyle(RIG_COLORS.muzzle, 1);
      g.fillRoundedRect(1, 14, 8, 5, 2);
      g.fillStyle(RIG_COLORS.beard, 1);
      g.fillTriangle(26, 30, 34, 30, 30, 38);
      g.fillStyle(RIG_COLORS.eye, 1);
      g.fillCircle(27, 19, 3);
    });

    bake(TEXTURE_KEYS.arm, 14, 34, (g) => {
      g.fillStyle(RIG_COLORS.torsoLight, 1);
      g.fillRoundedRect(1, 0, 12, 25, 6);
      g.fillStyle(RIG_COLORS.armHoof, 1);
      g.fillRoundedRect(1, 24, 12, 9, 3);
    });

    bake(TEXTURE_KEYS.leg, 16, 36, (g) => {
      g.fillStyle(RIG_COLORS.legLight, 1);
      g.fillRoundedRect(1, 0, 14, 26, 6);
      g.fillStyle(RIG_COLORS.legHoof, 1);
      g.fillRoundedRect(1, 25, 14, 10, 3);
    });

    bake(TEXTURE_KEYS.mug, 24, 24, (g) => {
      g.lineStyle(3, RIG_COLORS.mugMetal, 1);
      g.strokeRect(2, 6, 7, 12);
      g.fillStyle(RIG_COLORS.mugBeer, 1);
      g.fillRoundedRect(7, 5, 15, 18, 3);
      g.fillStyle(RIG_COLORS.mugFoam, 1);
      g.fillRoundedRect(6, 1, 17, 6, 3);
    });

    bake(TEXTURE_KEYS.stick, 12, 54, (g) => {
      g.fillStyle(RIG_COLORS.stickWood, 1);
      g.fillRoundedRect(1, 0, 10, 54, 4);
      g.fillStyle(RIG_COLORS.stickGrip, 1);
      g.fillRect(2, 40, 8, 8);
    });

    graphics.destroy();
  }

  setPosition(x, y) {
    this.floorX = x;
    this.floorY = y;
    this.container.setPosition(x, y);
    return this;
  }

  setFacing(direction) {
    this.facing = direction >= 0 ? 1 : -1;
    this.rig.setScale(this.facing, 1);
    return this;
  }

  setJumpHeight(height) {
    this.jumpHeight = Math.max(0, height);
    this.rig.y = -this.jumpHeight;

    const shadowScale = clamp(
      1 - this.jumpHeight / RIG_SHADOW.maxJumpHeight,
      RIG_SHADOW.minimumScale,
      1
    );
    this.shadow.setScale(shadowScale, shadowScale);
    this.shadow.setAlpha(RIG_SHADOW.alpha * shadowScale);
    return this;
  }

  setPartPose(name, { x, y, rotation, scaleX, scaleY } = {}) {
    const part = this.parts[name];
    if (!part) throw new Error(`Unknown rig part: ${name}`);
    if (x !== undefined) part.x = x;
    if (y !== undefined) part.y = y;
    if (rotation !== undefined) part.rotation = rotation;
    if (scaleX !== undefined) part.scaleX = scaleX;
    if (scaleY !== undefined) part.scaleY = scaleY;

    if (name === "frontArm") this.syncHandSocket();
    return this;
  }

  syncHandSocket() {
    const arm = this.parts.frontArm;
    const angle = arm.rotation + Math.PI / 2;
    this.handSocket.setPosition(
      arm.x + Math.cos(angle) * ARM_LENGTH,
      arm.y + Math.sin(angle) * ARM_LENGTH
    );
    this.handSocket.setRotation(arm.rotation);
    return this;
  }

  equip(textureKey) {
    const texture = textureKey === "mug" ? TEXTURE_KEYS.mug
      : textureKey === "stick" ? TEXTURE_KEYS.stick
        : textureKey;

    if (!this.scene.textures.exists(texture)) {
      throw new Error(`Unknown weapon texture: ${textureKey}`);
    }

    this.weapon?.destroy();
    this.weapon = this.scene.add.image(0, 0, texture);
    if (texture === TEXTURE_KEYS.mug) {
      this.weapon.setOrigin(0.15, 0.5);
    } else {
      this.weapon.setOrigin(0.5, 0.88);
      this.weapon.setRotation(0.45);
    }
    this.handSocket.add(this.weapon);
    return this.weapon;
  }

  getWorldPoint(object, localX = 0, localY = 0) {
    if (!object?.getWorldTransformMatrix) {
      throw new TypeError("A Phaser Game Object is required");
    }
    const matrix = object.getWorldTransformMatrix();
    const originX = object.displayOriginX ?? 0;
    const originY = object.displayOriginY ?? 0;
    return matrix.transformPoint(localX - originX, localY - originY);
  }

  getWorldBounds(object, localRect) {
    if (!object?.getWorldTransformMatrix) {
      throw new TypeError("A Phaser Game Object is required");
    }

    const matrix = object.getWorldTransformMatrix();
    const originX = object.displayOriginX ?? 0;
    const originY = object.displayOriginY ?? 0;
    const left = localRect.x - originX;
    const top = localRect.y - originY;
    const right = left + localRect.width;
    const bottom = top + localRect.height;
    const corners = [
      matrix.transformPoint(left, top),
      matrix.transformPoint(right, top),
      matrix.transformPoint(right, bottom),
      matrix.transformPoint(left, bottom)
    ];

    const xs = corners.map(point => point.x);
    const ys = corners.map(point => point.y);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const maxX = Math.max(...xs);
    const maxY = Math.max(...ys);

    return {
      corners,
      aabb: { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
    };
  }

  getFootHitArea() {
    const foot = this.parts.frontLeg;
    return this.getWorldBounds(foot, { x: 1, y: 25, width: 14, height: 10 });
  }

  getHandHitArea() {
    const hand = this.parts.frontArm;
    return this.getWorldBounds(hand, { x: 1, y: 24, width: 12, height: 9 });
  }

  getWeaponHitArea() {
    if (!this.weapon) return null;
    return this.getWorldBounds(this.weapon, {
      x: 0,
      y: 0,
      width: this.weapon.width,
      height: this.weapon.height
    });
  }

  destroy() {
    this.container.destroy(true);
    this.scene = null;
    this.parts = {};
    this.weapon = null;
  }
}
