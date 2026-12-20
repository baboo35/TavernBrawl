/**
 * entities/rig-fighter.js — Rig-скелет бойца с суставной анимацией и SAT хитбоксами
 */

var RigFighter = function(scene, x, y, options) {
    options = options || {};
    Phaser.GameObjects.Container.call(this, scene, x, y);
    scene.add.existing(this);

    this.isDummy = options.isDummy || false;
    this.maxHp = options.maxHp || 100;
    this.hp = this.maxHp;
    this.facing = 1;
    this.state = 'IDLE';
    this.isBlocking = false;
    this.z = 0;
    this.vz = 0;
    this.vx = 0;
    this.vy = 0;
    this.walkPhase = 0;
    this.heldItem = null;
    this.heldKey = null;
    this.activeTweens = [];
    this.activeAttack = null;
    this.baseTint = null;
    this.dummyLabel = null;
    this._build();
};

RigFighter.prototype = Object.create(Phaser.GameObjects.Container.prototype);
RigFighter.prototype.constructor = RigFighter;

RigFighter.prototype._build = function() {
    var scene = this.scene;
    this.shadow = scene.add.image(0, 0, 'goat-shadow');
    this.rig = scene.add.container(0, 0);
    this.backLeg  = scene.add.image(-6, -32, 'goat-leg').setOrigin(0.5, 0.12);
    this.backArm  = scene.add.image(-7, -70, 'goat-arm').setOrigin(0.5, 0.14);
    this.torso    = scene.add.image(0, -54, 'goat-torso').setOrigin(0.5, 0.5);
    this.head     = scene.add.image(3, -88, 'goat-head').setOrigin(0.45, 0.78);
    this.frontLeg = scene.add.image(7, -32, 'goat-leg').setOrigin(0.5, 0.12);
    this.frontArm = scene.add.image(9, -70, 'goat-arm').setOrigin(0.5, 0.14);
    this.handSocket = scene.add.container(9, -44);
    this.rig.add([this.backLeg, this.backArm, this.torso, this.head, this.frontLeg, this.frontArm, this.handSocket]);
    this.add([this.shadow, this.rig]);
    if (this.isDummy) {
        this.baseTint = 0xdbeafe;
        this.applyBaseTint();
        this.dummyLabel = scene.add.text(0, -132, 'МАНЕКЕН (100 HP)', {
            fontSize: '12px', fontFamily: 'monospace', color: '#1e293b',
            backgroundColor: '#e2e8f0', padding: { x: 6, y: 2 }
        }).setOrigin(0.5);
        this.add(this.dummyLabel);
    }
    this.syncHandSocket();
};

RigFighter.prototype.applyBaseTint = function() {
    var parts = [this.torso, this.head, this.frontArm, this.backArm, this.frontLeg, this.backLeg];
    for (var i = 0; i < parts.length; i++) {
        if (this.baseTint) parts[i].setTint(this.baseTint);
        else parts[i].clearTint();
    }
};

RigFighter.prototype.updateDummyLabel = function() {
    if (!this.dummyLabel) return;
    var status = this.state === 'KO' ? 'KO!' : Math.max(0, this.hp) + ' HP';
    this.dummyLabel.setText('МАНЕКЕН (' + status + ')');
};

RigFighter.prototype.setFacing = function(dir) {
    if (this.state === 'KO' || this.state === 'HURT') return;
    this.facing = dir >= 0 ? 1 : -1;
    this.rig.setScale(this.facing, 1);
};

RigFighter.prototype.clearBodyTweens = function() {
    for (var i = 0; i < this.activeTweens.length; i++) {
        if (this.activeTweens[i]) this.activeTweens[i].stop();
    }
    this.activeTweens = [];
    this.activeAttack = null;
};

RigFighter.prototype.syncHandSocket = function() {
    var armLen = 26;
    var angle = this.frontArm.rotation + Math.PI / 2;
    this.handSocket.setPosition(
        this.frontArm.x + Math.cos(angle) * armLen,
        this.frontArm.y + Math.sin(angle) * armLen
    );
    this.handSocket.setRotation(this.frontArm.rotation);
};

RigFighter.prototype.resetPose = function(keepState) {
    keepState = keepState || false;
    this.clearBodyTweens();
    this.rig.setPosition(0, -this.z);
    this.rig.setRotation(0);
    this.torso.setPosition(0, -54).setRotation(0).setScale(1, 1);
    this.head.setPosition(3, -88).setRotation(0);
    this.backArm.setPosition(-7, -70).setRotation(0.12);
    this.frontArm.setPosition(9, -70).setRotation(-0.15);
    this.backLeg.setPosition(-6, -32).setRotation(0);
    this.frontLeg.setPosition(7, -32).setRotation(0);
    if (this.heldItem) {
        this.heldItem.setRotation(this.heldKey === 'prop-stick' ? 0.45 : 0);
    }
    if (this.baseTint) this.applyBaseTint();
    this.syncHandSocket();
    if (!keepState) {
        if (this.isBlocking && this.state !== 'KO' && this.z === 0) {
            this.enterBlockPose();
        } else {
            this.state = (this.z > 0) ? 'JUMP' : 'IDLE';
        }
    }
};

RigFighter.prototype.enterBlockPose = function() {
    this.clearBodyTweens();
    this.state = 'BLOCK';
    this.rig.setPosition(0, -this.z);
    this.rig.setRotation(-0.06 * this.facing);
    this.torso.setPosition(-1, -52).setRotation(-0.05).setScale(1, 0.96);
    this.head.setPosition(0, -83).setRotation(0.06);
    this.backArm.setPosition(6, -68).setRotation(-2.25);
    this.frontArm.setPosition(3, -66).setRotation(-2.05);
    this.backLeg.setPosition(-8, -32).setRotation(0.18);
    this.frontLeg.setPosition(8, -32).setRotation(-0.2);
    this.syncHandSocket();
};

RigFighter.prototype.setBlock = function(active) {
    if (this.state === 'KO') return;
    this.isBlocking = active;
    if (active) {
        if (this.state === 'IDLE' || this.state === 'WALK') this.enterBlockPose();
    } else if (this.state === 'BLOCK') {
        this.resetPose();
    }
};

RigFighter.prototype.equip = function(textureKey) {
    if (this.state === 'KO') return;
    if (this.heldItem) { this.heldItem.destroy(); this.heldItem = null; }
    var item = this.scene.add.image(0, 0, textureKey);
    if (textureKey === 'prop-mug') {
        item.setOrigin(0.15, 0.5);
    } else {
        item.setOrigin(0.5, 0.88);
        item.setRotation(0.45);
    }
    this.handSocket.add(item);
    this.heldItem = item;
    this.heldKey = textureKey;
    this.syncHandSocket();
    if (!this.isBlocking) {
        var self = this;
        this.scene.tweens.add({
            targets: this.frontArm, rotation: -0.65, duration: 110, yoyo: true,
            onUpdate: function() { Phaser.Utils.Array.Remove(self.activeTweens, null); },
            onComplete: function() { self.syncHandSocket(); }
        });
    }
};

RigFighter.prototype.releaseHeldItem = function() {
    if (!this.heldItem) return null;
    this.syncHandSocket();
    var item = this.heldItem;
    var matrix = item.getWorldTransformMatrix();
    var worldPos = matrix.transformPoint(0, 0);
    this.handSocket.remove(item);
    item.setPosition(worldPos.x, worldPos.y);
    item.setScale(this.facing, 1);
    item.setRotation(matrix.rotation);
    item.setDepth(this.y + 5);
    var thrown = {
        sprite: item, key: this.heldKey, dir: this.facing, floorY: this.y,
        z: Math.max(20, this.z + 45), vx: this.facing * 540, vz: 90,
        damage: this.heldKey === 'prop-stick' ? 30 : 25
    };
    this.heldItem = null;
    this.heldKey = null;
    return thrown;
};

RigFighter.prototype.jump = function() {
    if (this.state === 'KO' || this.state === 'HURT' || this.z > 0) return;
    this.vz = 560;
    this.state = 'JUMP';
    this.backLeg.setRotation(0.35);
    this.frontLeg.setRotation(-0.45);
    this.backArm.setRotation(-0.6);
    this.frontArm.setRotation(-0.8);
    this.syncHandSocket();
};

RigFighter.prototype.punch = function() {
    var busyStates = ['KO', 'PUNCH', 'KICK', 'THROW', 'HURT'];
    for (var i = 0; i < busyStates.length; i++) {
        if (this.state === busyStates[i]) return;
    }
    this.resetPose(true);
    this.state = 'PUNCH';
    var dir = this.facing;
    var hasWeapon = Boolean(this.heldItem);
    var isStick = (this.heldKey === 'prop-stick');
    var damage = isStick ? 25 : (hasWeapon ? 20 : 15);
    this.activeAttack = { mode: hasWeapon ? 'WEAPON' : 'HAND', damage: damage, hitTargets: {} };
    var self = this;
    var addTween = function(t) { self.activeTweens.push(t); return t; };
    var removeNull = function() { Phaser.Utils.Array.Remove(self.activeTweens, null); };
    addTween(this.scene.tweens.add({ targets: this.rig, x: 16 * dir, rotation: 0.34 * dir, duration: 95, yoyo: true, hold: 70, ease: 'Back.Out', onUpdate: removeNull, onComplete: function() { self.activeAttack = null; if (self.state === 'PUNCH') self.resetPose(); } }));
    addTween(this.scene.tweens.add({ targets: this.frontArm, rotation: -1.55, x: 14, duration: 95, yoyo: true, hold: 70, ease: 'Back.Out', onUpdate: removeNull }));
    if (isStick && this.heldItem) {
        addTween(this.scene.tweens.add({ targets: this.heldItem, rotation: 2.85, duration: 95, yoyo: true, hold: 70, ease: 'Back.Out', onUpdate: removeNull }));
    }
    addTween(this.scene.tweens.add({ targets: this.backArm, rotation: 0.85, x: -11, duration: 95, yoyo: true, hold: 70, ease: 'Back.Out', onUpdate: removeNull }));
    addTween(this.scene.tweens.add({ targets: this.backLeg, rotation: 0.38, duration: 95, yoyo: true, hold: 70, ease: 'Back.Out', onUpdate: removeNull }));
};

RigFighter.prototype.kick = function() {
    var busyStates = ['KO', 'PUNCH', 'KICK', 'THROW', 'HURT'];
    for (var i = 0; i < busyStates.length; i++) {
        if (this.state === busyStates[i]) return;
    }
    this.resetPose(true);
    this.state = 'KICK';
    this.activeAttack = { mode: 'FOOT', damage: 20, hitTargets: {} };
    var self = this;
    var addTween = function(t) { self.activeTweens.push(t); return t; };
    var removeNull = function() { Phaser.Utils.Array.Remove(self.activeTweens, null); };
    addTween(this.scene.tweens.add({ targets: this.backLeg, x: 5, y: -29.5, rotation: 0.36, duration: 110, yoyo: true, hold: 95, ease: 'Cubic.Out', onUpdate: removeNull }));
    addTween(this.scene.tweens.add({ targets: this.torso, x: -6, y: -47, rotation: -0.56, scaleX: 0.84, duration: 110, yoyo: true, hold: 95, ease: 'Cubic.Out', onComplete: function() { self.activeAttack = null; if (self.state === 'KICK') self.resetPose(); }, onUpdate: removeNull }));
    addTween(this.scene.tweens.add({ targets: this.head, x: -22, y: -74, rotation: -0.22, duration: 110, yoyo: true, hold: 95, ease: 'Cubic.Out', onUpdate: removeNull }));
    addTween(this.scene.tweens.add({ targets: this.frontLeg, x: 13, y: -34, rotation: -1.72, duration: 110, yoyo: true, hold: 95, ease: 'Back.Out', onUpdate: removeNull }));
    addTween(this.scene.tweens.add({ targets: this.frontArm, x: -3, y: -64, rotation: -1.65, duration: 110, yoyo: true, hold: 95, ease: 'Cubic.Out', onUpdate: function() { self.syncHandSocket(); Phaser.Utils.Array.Remove(self.activeTweens, null); } }));
    addTween(this.scene.tweens.add({ targets: this.backArm, x: -16, y: -60, rotation: -1.35, duration: 110, yoyo: true, hold: 95, ease: 'Cubic.Out', onUpdate: removeNull }));
};

RigFighter.prototype.getHurtbox = function() {
    if (this.state === 'KO') {
        return { x: this.x - 46, y: this.y - 26, w: 92, h: 26, floorY: this.y, depthTolerance: 22 };
    }
    return { x: this.x - 22, y: this.y - this.z - 104, w: 44, h: 104, floorY: this.y, depthTolerance: 24 };
};

RigFighter.prototype.getActiveHitArea = function() {
    if (!this.activeAttack) return null;
    var targetSprite, localRect;
    if (this.activeAttack.mode === 'FOOT') {
        targetSprite = this.frontLeg;
        localRect = { x: 0, y: 23, w: 16, h: 13 };
    } else if (this.activeAttack.mode === 'WEAPON') {
        targetSprite = this.heldItem;
        localRect = { x: 0, y: 0, w: this.heldItem.width, h: this.heldItem.height };
    } else {
        targetSprite = this.frontArm;
        localRect = { x: 0, y: 22, w: 14, h: 12 };
    }
    var box = computeSpriteSubBox(targetSprite, localRect);
    return { corners: box.corners, aabb: box.aabb, floorY: this.y, damage: this.activeAttack.damage, mode: this.activeAttack.mode, hitTargets: this.activeAttack.hitTargets };
};

RigFighter.prototype.takeHit = function(damage, knockbackDir) {
    damage = damage || 15;
    knockbackDir = knockbackDir || (-this.facing);
    if (this.state === 'KO') return { blocked: false, actualDamage: 0 };
    var facingAttacker = (knockbackDir < 0 && this.facing === 1) || (knockbackDir > 0 && this.facing === -1);
    var blocked = this.state === 'BLOCK' && facingAttacker;
    var actualDamage = blocked ? Math.max(2, Math.round(damage * 0.2)) : damage;
    if (this.isDummy) {
        this.hp = Math.max(0, this.hp - actualDamage);
        this.updateDummyLabel();
        if (this.hp <= 0) { this.knockOut(knockbackDir); return { blocked: blocked, actualDamage: actualDamage }; }
    }
    if (blocked) {
        var pushX = knockbackDir * 7;
        if (this.scene && this.scene.arenaBounds) this.x = Phaser.Math.Clamp(this.x + pushX, this.scene.arenaBounds.left, this.scene.arenaBounds.right);
        var parts = [this.frontArm, this.backArm, this.torso];
        for (var i = 0; i < parts.length; i++) parts[i].setTint(0x60a5fa);
        this.scene.tweens.add({ targets: this.rig, x: knockbackDir * 6, duration: 70, yoyo: true, onComplete: function() { this.applyBaseTint(); } });
        return { blocked: true, actualDamage: actualDamage };
    }
    this.resetPose(true);
    this.state = 'HURT';
    var hurtParts = [this.torso, this.head, this.frontArm, this.backArm, this.frontLeg, this.backLeg];
    for (var i = 0; i < hurtParts.length; i++) hurtParts[i].setTint(0xff5252);
    var pushX2 = knockbackDir * 14;
    if (this.scene && this.scene.arenaBounds) this.x = Phaser.Math.Clamp(this.x + pushX2, this.scene.arenaBounds.left, this.scene.arenaBounds.right);
    var self = this;
    this.scene.tweens.add({ targets: this.rig, x: knockbackDir * 12, rotation: knockbackDir * 0.28, duration: 90, repeat: 1, yoyo: true, onComplete: function() { self.applyBaseTint(); if (self.state === 'HURT') self.resetPose(); } });
    return { blocked: false, actualDamage: actualDamage };
};

RigFighter.prototype.knockOut = function(fallDir) {
    if (this.state === 'KO') return;
    fallDir = fallDir || (-this.facing);
    this.isBlocking = false;
    this.vx = 0;
    this.vy = 0;
    this.resetPose(true);
    this.state = 'KO';
    if (this.isDummy) { this.hp = 0; this.updateDummyLabel(); }
    var rot = (fallDir >= 0) ? (Math.PI / 2) : (-Math.PI / 2);
    var self = this;
    this.activeTweens.push(this.scene.tweens.add({ targets: this.rig, y: -12, rotation: rot, duration: 280, ease: 'Bounce.Out' }));
};

RigFighter.prototype.recover = function() {
    this.z = 0;
    this.vz = 0;
    this.vx = 0;
    this.vy = 0;
    if (this.isDummy) { this.hp = this.maxHp; this.updateDummyLabel(); }
    this.resetPose(false);
    this.rig.setScale(this.facing * 1.12, 0.88);
    var self = this;
    this.scene.tweens.add({ targets: this.rig, scaleX: this.facing, scaleY: 1, duration: 160, ease: 'Back.Out' });
};

RigFighter.prototype.updateFighter = function(dt, moveX, moveY, bounds) {
    var wasAirborne = this.z > 0 || this.vz !== 0;
    if (wasAirborne) {
        this.z += this.vz * dt;
        this.vz -= 1480 * dt;
        if (this.z <= 0) { this.z = 0; this.vz = 0; this.vx = 0; this.vy = 0; if (this.state === 'JUMP') this.resetPose(); }
    }
    var shadowScale = Phaser.Math.Clamp(1 - this.z / 320, 0.55, 1);
    this.shadow.setScale(shadowScale, shadowScale);
    if (this.state === 'KO') { this.setDepth(this.y); return; }
    var speedX = 270, speedY = 185;
    var isAirborne = this.z > 0;
    var lockedOnGround = ['BLOCK', 'HURT', 'PUNCH', 'KICK', 'THROW'].indexOf(this.state) >= 0;
    var canSteer = isAirborne ? (this.state !== 'HURT' && this.state !== 'BLOCK') : !lockedOnGround;
    var hasInput = canSteer && (moveX !== 0 || moveY !== 0);
    if (isAirborne) {
        if (hasInput) {
            var len = Math.hypot(moveX, moveY) || 1;
            this.vx = stepTowards(this.vx, (moveX / len) * speedX, 950 * dt);
            this.vy = stepTowards(this.vy, (moveY / len) * speedY, 950 * 0.7 * dt);
            if (moveX !== 0 && this.state !== 'PUNCH' && this.state !== 'KICK' && this.state !== 'THROW') this.setFacing(moveX);
        }
    } else {
        if (hasInput) {
            var len2 = Math.hypot(moveX, moveY) || 1;
            this.vx = (moveX / len2) * speedX;
            this.vy = (moveY / len2) * speedY;
            if (moveX !== 0) this.setFacing(moveX);
        } else { this.vx = 0; this.vy = 0; }
    }
    if (this.vx !== 0 || this.vy !== 0) { this.x += this.vx * dt; this.y += this.vy * dt; }
    if (this.x <= bounds.left && this.vx < 0) { this.x = bounds.left; this.vx = 0; }
    else if (this.x >= bounds.right && this.vx > 0) { this.x = bounds.right; this.vx = 0; }
    if (this.y <= bounds.top && this.vy < 0) { this.y = bounds.top; this.vy = 0; }
    else if (this.y >= bounds.bottom && this.vy > 0) { this.y = bounds.bottom; this.vy = 0; }
    this.setDepth(this.y);
    var isMovingOnGround = !isAirborne && hasInput;
    if (!isAirborne && (this.state === 'IDLE' || this.state === 'WALK')) {
        if (isMovingOnGround) {
            if (this.state !== 'WALK') this.state = 'WALK';
            this.walkPhase += dt * 15;
            var swing = Math.sin(this.walkPhase) * 0.55;
            var bob = Math.abs(Math.cos(this.walkPhase)) * 4;
            this.frontLeg.setRotation(swing);
            this.backLeg.setRotation(-swing);
            this.frontArm.setRotation(-swing * 0.65);
            this.backArm.setRotation(swing * 0.65);
            this.rig.y = -bob;
            this.syncHandSocket();
        } else if (this.state === 'WALK') { this.resetPose(); }
    } else { this.rig.y = -this.z; }
};


