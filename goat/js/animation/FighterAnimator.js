const BASE_POSE = {
  backLeg: { x: -6, y: -32, rotation: 0 },
  backArm: { x: -7, y: -70, rotation: 0.12 },
  torso: { x: 0, y: -54, rotation: 0, scaleX: 1 },
  head: { x: 3, y: -88, rotation: 0 },
  frontLeg: { x: 7, y: -32, rotation: 0 },
  frontArm: { x: 9, y: -70, rotation: -0.15 },
  rig: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 }
};

// Положения и акценты перенесены с goatdemo.html.
// В частности, атаки используют наклон всего rig/торса, а не только конечности.
const POSES = {
  punch: {
    rig: { x: 16, y: 0, rotation: 0.34, scaleX: 1, scaleY: 1 },
    frontArm: { x: 14, y: -70, rotation: -1.55 },
    backArm: { x: -11, y: -70, rotation: 0.85 },
    backLeg: { x: -6, y: -32, rotation: 0.38 }
  },
  kick: {
    torso: { x: -6, y: -47, rotation: -0.56, scaleX: 0.84 },
    head: { x: -22, y: -74, rotation: -0.22 },
    backLeg: { x: 5, y: -29.5, rotation: 0.36 },
    // Отрицательный угол поднимает стопу снизу вверх — маэ гири.
    frontLeg: { x: 13, y: -34, rotation: -1.72 },
    frontArm: { x: -3, y: -64, rotation: -1.65 },
    backArm: { x: -16, y: -60, rotation: -1.35 }
  },
  block: {
    // Перенос стойки блока из GoatFighter.enterBlockPose() в goatdemo.html.
    rig: { x: 0, y: 0, rotation: -0.06, scaleX: 1, scaleY: 1 },
    torso: { x: -1, y: -52, rotation: -0.05, scaleX: 1, scaleY: 0.96 },
    head: { x: 0, y: -83, rotation: 0.06 },
    backArm: { x: 6, y: -68, rotation: -2.25 },
    frontArm: { x: 3, y: -66, rotation: -2.05 },
    backLeg: { x: -8, y: -32, rotation: 0.18 },
    frontLeg: { x: 8, y: -32, rotation: -0.2 }
  },
  jump: {
    // Исходная поза прыжка из GoatFighter.jump() в goatdemo.html.
    backLeg: { x: -6, y: -32, rotation: 0.35 },
    frontLeg: { x: 7, y: -32, rotation: -0.45 },
    backArm: { x: -7, y: -70, rotation: -0.6 },
    frontArm: { x: 9, y: -70, rotation: -0.8 }
  },
  hurt: {
    torso: { x: -3, y: -52, rotation: 0.22 },
    head: { x: -5, y: -83, rotation: 0.28 },
    frontArm: { x: 16, y: -65, rotation: -0.9 },
    backArm: { x: -13, y: -64, rotation: 0.7 },
    frontLeg: { x: 10, y: -30, rotation: -0.18 },
    backLeg: { x: -9, y: -29, rotation: 0.2 }
  },
  // Основной нокаут: персонаж падает всем rig плашмя на пол.
  ko: {
    rig: { x: 0, y: -12, rotation: Math.PI / 2, scaleX: 1, scaleY: 1 }
  },
  // Резервный KODEATH: прежняя разваливающаяся поза с отдельными конечностями.
  koDeath: {
    torso: { x: 0, y: -18, rotation: Math.PI / 2 },
    head: { x: 30, y: -20, rotation: 1.2 },
    frontArm: { x: 18, y: -5, rotation: 1.3 },
    backArm: { x: -8, y: -7, rotation: 1.7 },
    frontLeg: { x: -14, y: -5, rotation: -1.15 },
    backLeg: { x: -28, y: -2, rotation: -1.35 }
  }
};

const ANIMATION_TIMING = {
  throwWindupDuration: 110,
  throwReleaseDuration: 85,
  throwRecoveryDuration: 120,
  drinkDuration: 130,
  punchDuration: 330,
  kickDuration: 315,
  blockDuration: 140,
  hurtDuration: 360,
  knockoutDuration: 280,
  koDeathDuration: 520,
  recoverDuration: 420,
  resurrectDuration: 650,
  jumpInitialVelocity: 560,
  jumpGravity: 1480,
  jumpTakeoffEnd: 0.16,
  jumpLandingStart: 0.8,
  actionWindup: 0.35
};

const MOVEMENT_ANIMATION = {
  walkFrequency: 9,
  idleFrequency: 2.2,
  bodyBounce: 1.8,
  headBounce: 2.2,
  armSwing: 0.42,
  legSwing: 0.48
};

const ACTION_PHASES = {
  attack: [0.34, 0.66, 1],
  block: [0.25, 1],
  blockRelease: [0.35, 1],
  hurt: [0.25, 0.62, 1],
  knockout: [0.18, 1],
  koDeath: [0.35, 1]
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const lerp = (from, to, amount) => from + (to - from) * amount;
const smooth = value => value * value * (3 - 2 * value);

const interpolatePose = (from, to, amount) => {
  const pose = {};
  for (const name of Object.keys(BASE_POSE)) {
    const start = from[name] ?? BASE_POSE[name];
    const end = to[name] ?? BASE_POSE[name];
    pose[name] = {};
    for (const key of Object.keys(end)) {
      pose[name][key] = lerp(start[key] ?? end[key], end[key], amount);
    }
    for (const key of Object.keys(start)) {
      if (pose[name][key] === undefined) {
        pose[name][key] = lerp(start[key], end[key] ?? start[key], amount);
      }
    }
  }
  return pose;
};

/**
 * Visual pose controller. It only changes rig transforms; combat and damage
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
    this.jumpTween = null;
    this.actionFacing = null;
    this.isJumping = false;
    this.jumpProgress = 0;
    this.jumpStartPose = BASE_POSE;
    this.currentPose = BASE_POSE;
    this.destroyed = false;
    this.applyPose(BASE_POSE);
  }

  setMovement(amount) {
    this.movement = clamp(Math.abs(amount), 0, 1);
    return this;
  }

  update(delta) {
    if (this.destroyed || this.action || this.isJumping) return;

    this.elapsed += Math.max(0, delta) / 1000;
    const phase = this.elapsed * (this.movement > 0
      ? MOVEMENT_ANIMATION.walkFrequency
      : MOVEMENT_ANIMATION.idleFrequency);
    const stride = Math.sin(phase) * this.movement;
    const bounce = Math.abs(Math.cos(phase)) * this.movement;

    const pose = {
      ...BASE_POSE,
      torso: { ...BASE_POSE.torso, y: BASE_POSE.torso.y - bounce * MOVEMENT_ANIMATION.bodyBounce },
      head: { ...BASE_POSE.head, y: BASE_POSE.head.y - bounce * MOVEMENT_ANIMATION.headBounce },
      backArm: { ...BASE_POSE.backArm, rotation: BASE_POSE.backArm.rotation + stride * MOVEMENT_ANIMATION.armSwing },
      frontArm: { ...BASE_POSE.frontArm, rotation: BASE_POSE.frontArm.rotation - stride * MOVEMENT_ANIMATION.armSwing },
      backLeg: { ...BASE_POSE.backLeg, rotation: -stride * MOVEMENT_ANIMATION.legSwing },
      frontLeg: { ...BASE_POSE.frontLeg, rotation: stride * MOVEMENT_ANIMATION.legSwing }
    };

    this.applyPose(pose);
  }
  applyPose(pose) {
    this.currentPose = pose;
    for (const [name, transform] of Object.entries(pose)) {
      if (name === "rig") {
        const { x, y, rotation, scaleX, scaleY } = transform;
        const root = this.rig.rig;
        const facing = this.actionFacing ?? this.rig.facing;
        if (x !== undefined) root.x = x * facing;
        if (y !== undefined) root.y = -this.rig.jumpHeight + y;
        if (rotation !== undefined) root.rotation = rotation * facing;
        if (scaleX !== undefined) root.scaleX = facing * scaleX;
        if (scaleY !== undefined) root.scaleY = scaleY;
        continue;
      }
      this.rig.setPartPose(name, transform);
    }
    this.rig.syncHandSocket();
  }

  playAttack(type = "punch", { duration } = {}) {
    if (type !== "punch" && type !== "kick") {
      throw new RangeError(`Unsupported attack pose: ${type}`);
    }
    const totalDuration = duration ?? (type === "kick"
      ? ANIMATION_TIMING.kickDuration
      : ANIMATION_TIMING.punchDuration);
    return this.#playAction(type, POSES[type], totalDuration, ACTION_PHASES.attack);
  }

  playThrow({
    windupDuration = ANIMATION_TIMING.throwWindupDuration,
    releaseDuration = ANIMATION_TIMING.throwReleaseDuration,
    recoveryDuration = ANIMATION_TIMING.throwRecoveryDuration
  } = {}) {
    if (this.destroyed || this.action === "ko" || this.action === "koDeath") return this;

    const durations = [windupDuration, releaseDuration, recoveryDuration];
    if (durations.some(value => !Number.isFinite(value) || value < 0) ||
        durations.reduce((sum, value) => sum + value, 0) <= 0) {
      throw new RangeError("Throw animation durations must be non-negative finite numbers with a positive total");
    }

    this.actionTween?.stop();
    this.action = "throw";
    this.movement = 0;

    const neutral = this.currentPose ?? BASE_POSE;
    const windupPose = interpolatePose(neutral, {
      frontArm: { ...BASE_POSE.frontArm, rotation: 0.95 }
    }, 1);
    const releasePose = interpolatePose(neutral, {
      frontArm: { ...BASE_POSE.frontArm, rotation: -1.25 }
    }, 1);
    const totalDuration = durations.reduce((sum, value) => sum + value, 0);
    const windupEnd = windupDuration / totalDuration;
    const releaseEnd = (windupDuration + releaseDuration) / totalDuration;
    const driver = { progress: 0 };

    this.actionTween = this.scene.tweens.add({
      targets: driver,
      progress: 1,
      duration: totalDuration,
      ease: "Linear",
      onUpdate: () => {
        const p = driver.progress;
        let pose;
        if (p >= 1) {
          pose = this.isJumping ? this.#getJumpPose() : BASE_POSE;
        } else if (p < windupEnd) {
          pose = interpolatePose(neutral, windupPose, smooth(p / windupEnd));
        } else if (p < releaseEnd) {
          pose = interpolatePose(windupPose, releasePose,
            smooth((p - windupEnd) / (releaseEnd - windupEnd)));
        } else {
          const finalPose = this.isJumping ? this.#getJumpPose() : BASE_POSE;
          pose = interpolatePose(releasePose, finalPose,
            smooth((p - releaseEnd) / (1 - releaseEnd)));
        }
        this.applyPose(pose);
      },
      onComplete: () => {
        this.actionTween = null;
        this.action = null;
        this.applyPose(this.isJumping ? this.#getJumpPose() : BASE_POSE);
      }
    });

    return this;
  }

  playDrink({ duration = ANIMATION_TIMING.drinkDuration } = {}) {
    if (this.destroyed || this.action === "ko" || this.action === "koDeath") return this;
    if (!Number.isFinite(duration) || duration <= 0) {
      throw new RangeError("Drink animation duration must be a positive finite number");
    }

    this.actionTween?.stop();
    this.action = "drink";
    this.movement = 0;

    const neutral = this.currentPose ?? BASE_POSE;
    const drinkPose = interpolatePose(neutral, {
      frontArm: { ...BASE_POSE.frontArm, rotation: -2.35 },
      head: { ...BASE_POSE.head, rotation: -0.25 }
    }, 1);
    const driver = { progress: 0 };

    this.actionTween = this.scene.tweens.add({
      targets: driver,
      progress: 1,
      duration: duration * 2,
      ease: "Linear",
      onUpdate: () => {
        const p = driver.progress;
        const finalPose = this.isJumping ? this.#getJumpPose() : BASE_POSE;
        const pose = p < 0.5
          ? interpolatePose(neutral, drinkPose, smooth(p / 0.5))
          : interpolatePose(drinkPose, finalPose, smooth((p - 0.5) / 0.5));
        this.applyPose(pose);
      },
      onComplete: () => {
        this.actionTween = null;
        this.action = null;
        this.applyPose(this.isJumping ? this.#getJumpPose() : BASE_POSE);
      }
    });

    return this;
  }

  playBlock({ duration = ANIMATION_TIMING.blockDuration } = {}) {
    return this.#playAction("block", POSES.block, duration, ACTION_PHASES.block, true, "Sine.Out");
  }

  playJump({ initialVelocity = ANIMATION_TIMING.jumpInitialVelocity,
    gravity = ANIMATION_TIMING.jumpGravity } = {}) {
    if (!Number.isFinite(initialVelocity) || initialVelocity <= 0 ||
        !Number.isFinite(gravity) || gravity <= 0) {
      throw new RangeError("Jump velocity and gravity must be positive finite numbers");
    }
    if (this.destroyed || this.isJumping ||
        this.action === "ko" || this.action === "koDeath") return this;

    const duration = (2 * initialVelocity / gravity) * 1000;
    this.actionTween?.stop();
    this.actionTween = null;
    this.action = null;
    this.jumpTween?.stop();

    this.movement = 0;
    this.isJumping = true;
    this.jumpProgress = 0;
    this.jumpStartPose = this.currentPose ?? BASE_POSE;
    this.rig.setJumpHeight(0);

    const driver = { progress: 0 };
    this.jumpTween = this.scene.tweens.add({
      targets: driver,
      progress: 1,
      duration,
      ease: "Linear",
      onUpdate: () => {
        this.jumpProgress = driver.progress;
        const elapsed = duration * driver.progress / 1000;
        const height = Math.max(0,
          initialVelocity * elapsed - 0.5 * gravity * elapsed * elapsed);
        this.rig.setJumpHeight(height);

        // Прыжок управляет высотой независимо от текущей анимации тела.
        if (!this.action) this.applyPose(this.#getJumpPose());
      },
      onComplete: () => {
        this.jumpTween = null;
        this.isJumping = false;
        this.jumpProgress = 0;
        this.rig.setJumpHeight(0);
        if (!this.action) this.applyPose(BASE_POSE);
      }
    });

    return this;
  }

  #getJumpPose() {
    if (this.jumpProgress < ANIMATION_TIMING.jumpTakeoffEnd) {
      return interpolatePose(this.jumpStartPose, POSES.jump,
        smooth(this.jumpProgress / ANIMATION_TIMING.jumpTakeoffEnd));
    }
    if (this.jumpProgress < ANIMATION_TIMING.jumpLandingStart) {
      return POSES.jump;
    }
    return interpolatePose(POSES.jump, BASE_POSE,
      smooth((this.jumpProgress - ANIMATION_TIMING.jumpLandingStart) /
        (1 - ANIMATION_TIMING.jumpLandingStart)));
  }

  stopBlock({ duration = ANIMATION_TIMING.blockDuration } = {}) {
    if (this.action !== "block") return this;
    return this.#playAction("blockRelease", BASE_POSE, duration, ACTION_PHASES.blockRelease, false, "Sine.Out");
  }

  playHurt({ duration = ANIMATION_TIMING.hurtDuration } = {}) {
    return this.#playAction("hurt", POSES.hurt, duration, ACTION_PHASES.hurt);
  }

  playKnockout({ duration = ANIMATION_TIMING.knockoutDuration, hitDirection = 1 } = {}) {
    if (hitDirection !== -1 && hitDirection !== 1) {
      throw new RangeError("Knockout hitDirection must be -1 (source left) or 1 (source right)");
    }

    // Фиксируем facing на всю KO-последовательность: смена F во время tween
    // не должна менять мировое направление уже начавшегося падения.
    this.actionFacing = this.rig.facing;
    // Падаем от источника удара. applyPose() зеркалит угол через actionFacing.
    const fallDirection = -hitDirection;
    const target = {
      rig: {
        ...POSES.ko.rig,
        rotation: fallDirection * this.actionFacing * Math.PI / 2
      }
    };
    return this.#playAction("ko", target, duration, ACTION_PHASES.knockout, true, "Bounce.Out");
  }

  playKoDeath({ duration = ANIMATION_TIMING.koDeathDuration } = {}) {
    return this.#playAction("koDeath", POSES.koDeath, duration, ACTION_PHASES.koDeath, true);
  }

  playRecover({ duration = ANIMATION_TIMING.recoverDuration } = {}) {
    if (this.destroyed || this.action !== "ko" || this.actionTween) return this;
    if (!Number.isFinite(duration) || duration <= 0) {
      throw new RangeError("Recover animation duration must be a positive finite number");
    }

    // KO may have interrupted a jump. Recovery starts on the arena floor.
    this.jumpTween?.stop();
    this.jumpTween = null;
    this.isJumping = false;
    this.jumpProgress = 0;
    this.rig.setJumpHeight(0);

    this.actionTween?.stop();
    this.movement = 0;
    this.action = "recover";

    // KO stores its root rotation in the facing space captured at impact.
    // Rebase that rotation to the fighter's CURRENT facing before recovery,
    // then release the KO facing lock. This preserves the lying world angle
    // while rotating upright without changing the selected facing direction.
    const lockedFacing = this.actionFacing ?? this.rig.facing;
    const currentFacing = this.rig.facing;
    const currentPose = this.currentPose ?? POSES.ko;
    const startPose = {
      ...currentPose,
      rig: {
        ...currentPose.rig,
        rotation: (currentPose.rig?.rotation ?? 0) * lockedFacing / currentFacing
      }
    };
    this.actionFacing = null;

    const driver = { progress: 0 };
    this.actionTween = this.scene.tweens.add({
      targets: driver,
      progress: 1,
      duration,
      ease: "Linear",
      onUpdate: () => {
        this.applyPose(interpolatePose(startPose, BASE_POSE, smooth(driver.progress)));
      },
      onComplete: () => {
        this.actionTween = null;
        this.action = null;
        this.actionFacing = null;
        this.applyPose(BASE_POSE);
      }
    });

    return this;
  }

  playResurrect({ duration = ANIMATION_TIMING.resurrectDuration } = {}) {
    if (this.destroyed || this.action !== "koDeath" || this.actionTween) return this;
    if (!Number.isFinite(duration) || duration <= 0) {
      throw new RangeError("Resurrect animation duration must be a positive finite number");
    }

    this.jumpTween?.stop();
    this.jumpTween = null;
    this.isJumping = false;
    this.jumpProgress = 0;
    this.rig.setJumpHeight(0);
    this.movement = 0;
    this.action = "resurrect";

    const startPose = this.currentPose ?? POSES.koDeath;
    const driver = { progress: 0 };
    this.actionTween = this.scene.tweens.add({
      targets: driver,
      progress: 1,
      duration,
      ease: "Linear",
      onUpdate: () => {
        this.applyPose(interpolatePose(startPose, BASE_POSE, smooth(driver.progress)));
      },
      onComplete: () => {
        this.actionTween = null;
        this.action = null;
        this.actionFacing = null;
        this.applyPose(BASE_POSE);
      }
    });

    return this;
  }

  #playAction(name, targetPose, duration, phasePoints, terminal = false, ease = "Linear") {
    if (this.destroyed) return this;
    this.actionTween?.stop();
    this.action = name;

    const driver = { progress: 0 };
    const neutral = this.currentPose ?? BASE_POSE;
    const windup = interpolatePose(neutral, targetPose, ANIMATION_TIMING.actionWindup);

    this.actionTween = this.scene.tweens.add({
      targets: driver,
      progress: 1,
      duration: Math.max(1, duration),
      ease,
      onUpdate: () => {
        const p = driver.progress;
        let pose;
        if (p < phasePoints[0]) {
          pose = interpolatePose(neutral, windup, smooth(p / phasePoints[0]));
        } else if (p < phasePoints[1]) {
          pose = interpolatePose(windup, targetPose,
            smooth((p - phasePoints[0]) / (phasePoints[1] - phasePoints[0])));
        } else if (p >= 1) {
          // Не вычисляем recoveryProgress на конечной точке: если phasePoints[1] === 1,
          // знаменатель равен нулю. На последнем кадре применяем целевую позу напрямую.
          pose = targetPose;
        } else if (terminal) {
          pose = targetPose;
        } else {
          const recoveryProgress = (p - phasePoints[1]) / (1 - phasePoints[1]);
          pose = interpolatePose(targetPose, neutral, smooth(recoveryProgress));
        }
        this.applyPose(pose);
      },
      onComplete: () => {
        this.actionTween = null;
        this.action = terminal ? name : null;
        const finalPose = terminal
          ? interpolatePose(BASE_POSE, targetPose, 1)
          : (this.isJumping ? this.#getJumpPose() : BASE_POSE);
        this.applyPose(finalPose);
      }
    });

    return this;
  }

  reset() {
    this.actionTween?.stop();
    this.actionTween = null;
    this.jumpTween?.stop();
    this.jumpTween = null;
    this.action = null;
    this.actionFacing = null;
    this.isJumping = false;
    this.jumpProgress = 0;
    this.movement = 0;
    this.elapsed = 0;
    this.rig.setJumpHeight(0);
    this.applyPose(BASE_POSE);
    return this;
  }

  destroy() {
    this.actionTween?.stop();
    this.actionTween = null;
    this.jumpTween?.stop();
    this.jumpTween = null;
    this.action = null;
    this.actionFacing = null;
    this.isJumping = false;
    this.destroyed = true;
    this.scene = null;
    this.rig = null;
  }
}
