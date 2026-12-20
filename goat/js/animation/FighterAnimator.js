const BASE_POSE = {
  backLeg: { x: -6, y: -32, rotation: 0 },
  backArm: { x: -7, y: -70, rotation: 0.12 },
  torso: { x: 0, y: -54, rotation: 0 },
  head: { x: 3, y: -88, rotation: 0 },
  frontLeg: { x: 7, y: -32, rotation: 0 },
  frontArm: { x: 9, y: -70, rotation: -0.15 }
};

const POSES = {
  punch: {
    torso: { x: 2, y: -55, rotation: -0.12 },
    head: { x: 4, y: -91, rotation: -0.08 },
    frontArm: { x: 17, y: -72, rotation: -1.05 },
    backArm: { x: -8, y: -68, rotation: 0.3 },
    frontLeg: { x: 9, y: -31, rotation: -0.12 },
    backLeg: { x: -7, y: -31, rotation: 0.12 }
  },
  kick: {
    torso: { x: -2, y: -57, rotation: 0.16 },
    head: { x: 1, y: -91, rotation: 0.08 },
    frontArm: { x: 14, y: -68, rotation: -0.65 },
    backArm: { x: -10, y: -68, rotation: 0.48 },
    frontLeg: { x: 24, y: -45, rotation: 1.12 },
    backLeg: { x: -8, y: -30, rotation: 0.18 }
  },
  hurt: {
    torso: { x: -3, y: -52, rotation: 0.22 },
    head: { x: -5, y: -83, rotation: 0.28 },
    frontArm: { x: 16, y: -65, rotation: -0.9 },
    backArm: { x: -13, y: -64, rotation: 0.7 },
    frontLeg: { x: 10, y: -30, rotation: -0.18 },
    backLeg: { x: -9, y: -29, rotation: 0.2 }
  },
  ko: {
    torso: { x: 0, y: -18, rotation: Math.PI / 2 },
    head: { x: 30, y: -20, rotation: 1.2 },
    frontArm: { x: 18, y: -5, rotation: 1.3 },
    backArm: { x: -8, y: -7, rotation: 1.7 },
    frontLeg: { x: -14, y: -5, rotation: -1.15 },
    backLeg: { x: -28, y: -2, rotation: -1.35 }
  }
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const lerp = (from, to, amount) => from + (to - from) * amount;
const smooth = value => value * value * (3 - 2 * value);

const interpolatePose = (from, to, amount) => {
  const pose = {};
  for (const name of Object.keys(BASE_POSE)) {
    const start = from[name] ?? BASE_POSE[name];
    const end = to[name] ?? BASE_POSE[name];
    pose[name] = {
      x: lerp(start.x, end.x, amount),
      y: lerp(start.y, end.y, amount),
      rotation: lerp(start.rotation, end.rotation, amount)
    };
  }
  return pose;
};

/**
 * Procedural pose controller. It only changes rig transforms; combat and damage
 * are intentionally outside this class.
 */
export default class FighterAnimator {
  constructor(scene, rig) {
    if (!scene || !rig?.parts) {
      throw new TypeError("FighterAnimator requires a scene and FighterRig");
    }

    this.scene = scene;
    this.rig = rig;
    this.elapsed = 0;
    this.movement = 0;
    this.action = null;
    this.actionTween = null;
    this.destroyed = false;
    this.applyPose(BASE_POSE);
  }

  setMovement(amount) {
    this.movement = clamp(Math.abs(amount), 0, 1);
    return this;
  }

  update(delta) {
    if (this.destroyed || this.action) return;

    this.elapsed += Math.max(0, delta) / 1000;
    const phase = this.elapsed * (this.movement > 0 ? 9 : 2.2);
    const stride = Math.sin(phase) * this.movement;
    const bounce = Math.abs(Math.cos(phase)) * this.movement;

    const pose = {
      ...BASE_POSE,
      torso: { ...BASE_POSE.torso, y: -54 - bounce * 1.8 },
      head: { ...BASE_POSE.head, y: -88 - bounce * 2.2 },
      backArm: {
        ...BASE_POSE.backArm,
        rotation: 0.12 + stride * 0.42
      },
      frontArm: {
        ...BASE_POSE.frontArm,
        rotation: -0.15 - stride * 0.42
      },
      backLeg: {
        ...BASE_POSE.backLeg,
        rotation: -stride * 0.48
      },
      frontLeg: {
        ...BASE_POSE.frontLeg,
        rotation: stride * 0.48
      }
    };

    this.applyPose(pose);
  }

  applyPose(pose) {
    for (const [name, transform] of Object.entries(pose)) {
      this.rig.setPartPose(name, transform);
    }
    this.rig.syncHandSocket();
  }

  playAttack(type = "punch", { duration = 420 } = {}) {
    if (type !== "punch" && type !== "kick") {
      throw new RangeError(`Unsupported attack pose: ${type}`);
    }
    return this.#playAction(type, POSES[type], duration, [0.28, 0.58, 1]);
  }

  playHurt({ duration = 360 } = {}) {
    return this.#playAction("hurt", POSES.hurt, duration, [0.25, 0.62, 1]);
  }

  playKnockout({ duration = 520 } = {}) {
    return this.#playAction("ko", POSES.ko, duration, [0.35, 1], true);
  }

  #playAction(name, targetPose, duration, phasePoints, terminal = false) {
    if (this.destroyed) return this;
    this.actionTween?.stop();
    this.movement = 0;
    this.action = name;

    const driver = { progress: 0 };
    const neutral = BASE_POSE;
    const windup = interpolatePose(neutral, targetPose, 0.35);
    const recovery = interpolatePose(targetPose, neutral, 0.18);

    this.actionTween = this.scene.tweens.add({
      targets: driver,
      progress: 1,
      duration: Math.max(1, duration),
      ease: "Linear",
      onUpdate: () => {
        const p = driver.progress;
        let pose;
        if (p < phasePoints[0]) {
          pose = interpolatePose(neutral, windup, smooth(p / phasePoints[0]));
        } else if (p < phasePoints[1]) {
          pose = interpolatePose(windup, targetPose,
            smooth((p - phasePoints[0]) / (phasePoints[1] - phasePoints[0])));
        } else {
          const recoveryProgress = (p - phasePoints[1]) / (1 - phasePoints[1]);
          pose = terminal
            ? interpolatePose(targetPose, targetPose, recoveryProgress)
            : interpolatePose(recovery, neutral, smooth(recoveryProgress));
        }
        this.applyPose(pose);
      },
      onComplete: () => {
        this.actionTween = null;
        this.action = terminal ? "ko" : null;
        this.applyPose(terminal ? targetPose : neutral);
      }
    });

    return this;
  }

  reset() {
    this.actionTween?.stop();
    this.actionTween = null;
    this.action = null;
    this.movement = 0;
    this.elapsed = 0;
    this.applyPose(BASE_POSE);
    return this;
  }

  destroy() {
    this.actionTween?.stop();
    this.actionTween = null;
    this.action = null;
    this.destroyed = true;
    this.scene = null;
    this.rig = null;
  }
}
