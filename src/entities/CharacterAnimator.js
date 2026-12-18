import * as THREE from 'three';
import { clamp, damp, lerp } from '../utils/math.js';

// Procedural key poses layered over locomotion; values are joint-angle offsets.
const ATTACK_POSES = {
  1: [ // quick right-to-left horizontal cut
    [0,    {}],
    [0.24, { spineY: 0.26, chestY: 0.22, pelvisYaw: 0.12, rShoulderX: -0.18, rShoulderY: 0.18, rShoulderZ: -0.66, rForearmX: -0.3, rForearmZ: -0.14, rWristY: 0.22, lShoulderZ: 0.12, rHipX: -0.1, lHipX: 0.08 }],
    [0.5,  { spineY: -0.34, chestY: -0.24, pelvisYaw: -0.12, rShoulderX: 0.22, rShoulderY: -0.36, rShoulderZ: 0.62, rForearmX: 0.24, rForearmZ: 0.12, rWristY: -0.16, lShoulderZ: -0.08, rHipX: 0.16, lHipX: -0.12 }],
    [0.76, { spineY: -0.12, chestY: -0.08, pelvisYaw: -0.04, rShoulderX: 0.08, rShoulderY: -0.08, rShoulderZ: 0.22, rForearmX: -0.08, rWristY: -0.06, rHipX: 0.04, lHipX: -0.03 }],
    [1,    {}]
  ],
  2: [ // stronger left-to-right reverse cut
    [0,    {}],
    [0.28, { spineY: -0.32, chestY: -0.24, pelvisYaw: -0.16, rShoulderX: -0.2, rShoulderY: -0.18, rShoulderZ: 0.72, rForearmX: -0.38, rForearmZ: 0.12, rWristY: -0.18, lShoulderZ: -0.18, rHipX: 0.15, lHipX: -0.12 }],
    [0.53, { spineY: 0.38, chestY: 0.29, pelvisYaw: 0.18, rShoulderX: 0.16, rShoulderY: 0.38, rShoulderZ: -0.72, rForearmX: 0.32, rForearmZ: -0.1, rWristY: 0.2, lShoulderZ: 0.14, rHipX: -0.2, lHipX: 0.14 }],
    [0.78, { spineY: 0.14, chestY: 0.1, pelvisYaw: 0.06, rShoulderX: 0.08, rShoulderY: 0.1, rShoulderZ: -0.25, rForearmX: -0.04, rWristY: 0.08, rHipX: -0.05, lHipX: 0.04 }],
    [1,    {}]
  ],
  3: [ // overhead finisher with a planted step
    [0,    {}],
    [0.25, { spineX: -0.18, spineY: -0.2, chestX: -0.18, pelvisYaw: -0.18, rShoulderX: -1.28, rShoulderY: -0.08, rShoulderZ: -0.44, rForearmX: -0.62, rForearmZ: -0.08, rWristX: -0.16, lShoulderX: -0.16, lShoulderZ: 0.18, rHipX: -0.35, lHipX: 0.18, rKnee: 0.12 }],
    [0.54, { spineX: 0.34, spineY: 0.1, chestX: 0.3, pelvisYaw: 0.24, rShoulderX: 0.82, rShoulderY: 0.16, rShoulderZ: 0.18, rForearmX: 0.3, rForearmZ: 0.02, rWristX: 0.18, lShoulderX: -0.22, lShoulderZ: -0.16, rHipX: 0.28, lHipX: -0.26, lKnee: 0.2 }],
    [0.78, { spineX: 0.22, spineY: 0.04, chestX: 0.16, pelvisYaw: 0.08, rShoulderX: 0.38, rShoulderY: 0.06, rShoulderZ: 0.06, rForearmX: 0.1, lShoulderX: -0.08, rHipX: 0.12, lHipX: -0.1 }],
    [1,    {}]
  ],
  4: [ // diagonal cut, used as a distinct follow-up opener
    [0,    {}],
    [0.27, { spineY: -0.28, chestY: -0.22, pelvisYaw: -0.1, rShoulderX: -0.48, rShoulderY: -0.22, rShoulderZ: 0.7, rForearmX: -0.42, rForearmZ: 0.12, rWristY: -0.16, lShoulderZ: -0.12, rHipX: 0.12, lHipX: -0.1 }],
    [0.52, { spineX: 0.18, spineY: 0.32, chestX: 0.14, chestY: 0.24, pelvisYaw: 0.14, rShoulderX: 0.48, rShoulderY: 0.28, rShoulderZ: -0.58, rForearmX: 0.22, rForearmZ: -0.14, rWristY: 0.2, lShoulderZ: 0.12, rHipX: -0.18, lHipX: 0.14 }],
    [0.78, { spineY: 0.12, chestY: 0.08, pelvisYaw: 0.04, rShoulderX: 0.2, rShoulderZ: -0.2, rForearmX: 0.02, rHipX: -0.04, lHipX: 0.03 }],
    [1,    {}]
  ]
};

function sampleAttackPose(attackId, progress) {
  const frames = ATTACK_POSES[attackId] || ATTACK_POSES[1];
  for (let i = 1; i < frames.length; i++) {
    if (progress <= frames[i][0]) {
      const [fromT, from] = frames[i - 1];
      const [toT, to] = frames[i];
      const raw = clamp((progress - fromT) / (toT - fromT), 0, 1);
      const t = raw * raw * (3 - 2 * raw); // smoothstep acceleration/deceleration
      const pose = {};
      for (const key of new Set([...Object.keys(from), ...Object.keys(to)])) {
        pose[key] = lerp(from[key] || 0, to[key] || 0, t);
      }
      return pose;
    }
  }
  return {};
}

/**
 * Karakter iskelet eklemlerini durma, yürüme, koşma ve zıplama durumlarına göre
 * yumuşak biçimde canlandıran prosedürel animasyon sistemi.
 * Kılıç, kalkan ve atlı duruş katmanlarını eklem hareketleriyle harmanlar.
 */
export class CharacterAnimator {
  constructor(rig) {
    this.rig = rig;
    this.walkCycle = 0;
    this.state = 'idle'; // idle | walk | run | jump
    this.landSquash = 0;
    this.attackTimer = 0;
    this.attackElapsed = 0;
    this.attackDuration = 0.72;
    this.attackId = 1;
    this.attackPower = 1;
    this.guardTarget = 0;
    this.guardBlend = 0;
    this.hitTimer = 0;
    this.blockTimer = 0;
    this.deathTimer = 0;
    this.trailHistory = [];
    this.trailFade = 0;
    this._createSwordTrail();
  }

  triggerLand() {
    this.landSquash = 1.0;
  }

  triggerAttack(duration = 0.72, attack = {}) {
    this.attackDuration = duration;
    this.attackId = attack.id || 1;
    this.attackPower = attack.power || 1;
    this.attackElapsed = 0;
    this.attackTimer = duration;
    this.trailHistory.length = 0;
  }

  setGuarding(guarding) {
    this.guardTarget = guarding ? 1 : 0;
  }

  triggerHit() {
    this.hitTimer = 0.26;
  }

  triggerBlockHit() {
    this.blockTimer = 0.24;
  }

  triggerDeath() {
    this.deathTimer = 1.15;
  }

  _createSwordTrail() {
    if (this.swordTrail) {
      this.swordTrail.parent?.remove(this.swordTrail);
      this.swordTrail.geometry.dispose();
      this.swordTrail.material.dispose();
      this.swordTrail = null;
    }
    const sword = this.rig.equippedVisuals?.sword;
    if (!sword) return;
    this.trailSegments = 8;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.trailSegments * 2 * 3), 3));
    const indices = [];
    for (let i = 0; i < this.trailSegments - 1; i++) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    geometry.setIndex(indices);
    const material = new THREE.MeshBasicMaterial({
      color: 0xa7ddff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    });
    this.swordTrail = new THREE.Mesh(geometry, material);
    this.swordTrail.frustumCulled = false;
    this.swordTrail.renderOrder = 3;
    (this.rig.root.parent || this.rig.root).add(this.swordTrail);
  }

  refreshSwordTrail() {
    this.trailHistory.length = 0;
    this._createSwordTrail();
  }

  _updateSwordTrail(dt) {
    if (!this.swordTrail) return;
    const sword = this.rig.equippedVisuals?.sword;
    if (!sword) return;
    const progress = this.attackElapsed / this.attackDuration;
    const drawing = this.attackTimer > 0 && progress > 0.2 && progress < 0.88;
    if (drawing) {
      this.rig.root.updateMatrixWorld(true);
      const base = new THREE.Vector3(0, 0.1, 0).applyMatrix4(sword.matrixWorld);
      const tip = new THREE.Vector3(0, 1.22, 0).applyMatrix4(sword.matrixWorld);
      this.trailHistory.unshift([tip, base]);
      this.trailHistory.length = Math.min(this.trailHistory.length, this.trailSegments);
      this.trailFade = 1;
    } else {
      this.trailFade = Math.max(0, this.trailFade - dt * 7.5);
    }

    const positions = this.swordTrail.geometry.attributes.position.array;
    for (let i = 0; i < this.trailSegments; i++) {
      const sample = this.trailHistory[i] || this.trailHistory[this.trailHistory.length - 1];
      if (!sample) continue;
      positions.set(sample[0].toArray(), i * 6);
      positions.set(sample[1].toArray(), i * 6 + 3);
    }
    this.swordTrail.geometry.attributes.position.needsUpdate = true;
    this.swordTrail.material.opacity = this.trailFade * (0.4 + this.attackPower * 0.18);
    this.swordTrail.visible = this.trailFade > 0.01;
  }

  update(dt, elapsed, { speed, isRunning, isGrounded, verticalVelocity, mounted = false }) {
    const j = this.rig.joints;
    this.landSquash = damp(this.landSquash, 0, 11, dt);
    if (this.attackTimer > 0) {
      this.attackElapsed = Math.min(this.attackDuration, this.attackElapsed + dt);
      this.attackTimer = Math.max(0, this.attackDuration - this.attackElapsed);
    }
    this.guardBlend = damp(this.guardBlend, this.guardTarget, 15, dt);
    this.hitTimer = Math.max(0, this.hitTimer - dt);
    this.blockTimer = Math.max(0, this.blockTimer - dt);
    this.deathTimer = Math.max(0, this.deathTimer - dt);

    // Durum belirleme
    if (mounted) {
      this.state = 'ride';
    } else if (!isGrounded) {
      this.state = 'jump';
    } else if (speed > 5.2 && isRunning) {
      this.state = 'run';
    } else if (speed > 0.35) {
      this.state = 'walk';
    } else {
      this.state = 'idle';
    }

    // Hedef eklem açıları
    let pelvisY = 0.94;
    let spineX = 0.02;
    let spineY = 0;
    let chestX = 0;

    let rHipX = 0;
    let lHipX = 0;
    let rShinX = 0;
    let lShinX = 0;

    let rArmX = -0.14;
    let rArmZ = -0.1;
    let rForeX = -0.28;

    let lArmX = -0.1;
    let lArmZ = 0.14;
    let lForeX = -0.35;

    let capeX = 0.1;

    if (this.state === 'ride') {
      pelvisY = 0.94;
      spineX = -0.06;
      rHipX = -0.7;
      lHipX = -0.7;
      rShinX = 1.0;
      lShinX = 1.0;
      j.rightHip.rotation.z = damp(j.rightHip.rotation.z, -0.26, 10, dt);
      j.leftHip.rotation.z = damp(j.leftHip.rotation.z, 0.26, 10, dt);
      rArmX = -0.22;
      lArmX = -0.22;
      rForeX = -0.45;
      lForeX = -0.45;
    } else if (this.state === 'idle') {
      const breath = Math.sin(elapsed * 2.1);
      pelvisY = 0.94 - this.landSquash * 0.08;
      chestX = breath * 0.025;
      rArmX = -0.12 + breath * 0.03;
      rForeX = -0.32;
      lArmX = -0.15 - breath * 0.02;
      lForeX = -0.48;
      capeX = 0.08 + Math.sin(elapsed * 1.8) * 0.04;
    } else if (this.state === 'walk' || this.state === 'run') {
      const running = this.state === 'run';
      const cadence = running ? 11.2 : 7.6;
      const amp = running ? 0.72 : 0.46;

      this.walkCycle += dt * cadence * Math.max(0.55, speed / (running ? 7.5 : 4.2));
      const s = Math.sin(this.walkCycle);
      const c = Math.cos(this.walkCycle);

      pelvisY = 0.94 + Math.abs(c) * (running ? 0.055 : 0.028) - this.landSquash * 0.06;
      spineX = running ? 0.22 : 0.08;
      spineY = s * (running ? 0.12 : 0.07);

      // Bacak salınımı (+X öne doğru bükme veya geri atma: Three.js sağ el kuralında
      // karakter +Z'ye bakıyorsa, -X rotasyonu bacağı +Z öne kaldırır!)
      rHipX = -s * amp;
      lHipX = s * amp;

      // Diz arkada bükülür
      rShinX = Math.max(0, -s) * (running ? 0.95 : 0.55) + 0.08;
      lShinX = Math.max(0, s) * (running ? 0.95 : 0.55) + 0.08;

      // Kolların zıt salınımı
      rArmX = s * (running ? 0.58 : 0.36) - 0.15;
      lArmX = -s * (running ? 0.48 : 0.28) - 0.16;
      rForeX = running ? -0.78 : -0.38;
      lForeX = running ? -0.72 : -0.45;
      rArmZ = -0.12;
      lArmZ = 0.16;

      capeX = (running ? 0.62 : 0.28) + Math.sin(this.walkCycle * 2) * 0.08;
    } else if (this.state === 'jump') {
      const rising = verticalVelocity > 0;
      pelvisY = 0.95;
      spineX = rising ? 0.12 : 0.18;
      rHipX = rising ? -0.48 : -0.22;
      lHipX = rising ? 0.28 : -0.12;
      rShinX = rising ? 0.78 : 0.42;
      lShinX = rising ? 0.35 : 0.36;

      rArmX = -0.55;
      rArmZ = -0.32;
      rForeX = -0.45;

      lArmX = -0.48;
      lArmZ = 0.38;
      lForeX = -0.52;

      capeX = rising ? 0.45 : 0.78;
    }

    const attackProgress = this.attackTimer > 0 ? this.attackElapsed / this.attackDuration : 1;
    const attackPose = this.attackTimer > 0 ? sampleAttackPose(this.attackId, attackProgress) : {};
    spineX += attackPose.spineX || 0;
    spineY += attackPose.spineY || 0;
    chestX += attackPose.chestX || 0;
    const pelvisYaw = attackPose.pelvisYaw || 0;
    let chestYaw = attackPose.chestY || 0;
    rArmX += attackPose.rShoulderX || 0;
    rArmZ += attackPose.rShoulderZ || 0;
    rForeX += attackPose.rForearmX || 0;
    lArmX += attackPose.lShoulderX || 0;
    lArmZ += attackPose.lShoulderZ || 0;
    rHipX += attackPose.rHipX || 0;
    lHipX += attackPose.lHipX || 0;
    rShinX += attackPose.rKnee || 0;
    lShinX += attackPose.lKnee || 0;

    if (this.guardBlend > 0.001) {
      lArmX = lerp(lArmX, -0.64, this.guardBlend);
      lArmZ = lerp(lArmZ, 0.38, this.guardBlend);
      lForeX = lerp(lForeX, -0.86, this.guardBlend);
      spineX += 0.08 * this.guardBlend;
      const blockKick = this.blockTimer > 0 ? Math.sin((1 - this.blockTimer / 0.24) * Math.PI) : 0;
      lArmX += blockKick * 0.24;
      spineX -= blockKick * 0.08;
    }

    const hitKick = this.hitTimer > 0 ? Math.sin((1 - this.hitTimer / 0.26) * Math.PI) : 0;
    spineX += hitKick * 0.24;
    spineY += hitKick * 0.16;
    rArmX -= hitKick * 0.18;

    if (this.deathTimer > 0) {
      const fallen = 1 - this.deathTimer / 1.15;
      spineX = lerp(spineX, 1.18, fallen);
      rArmX = lerp(rArmX, 0.8, fallen);
      lArmX = lerp(lArmX, 0.78, fallen);
      rHipX = lerp(rHipX, -0.48, fallen);
      lHipX = lerp(lHipX, -0.35, fallen);
      pelvisY = lerp(pelvisY, 0.58, fallen);
    }

    const blend = 13;
    if (!mounted) {
      j.rightHip.rotation.z = damp(j.rightHip.rotation.z, 0, blend, dt);
      j.leftHip.rotation.z = damp(j.leftHip.rotation.z, 0, blend, dt);
    }
    j.pelvis.position.y = damp(j.pelvis.position.y, pelvisY, blend, dt);
    j.pelvis.rotation.y = damp(j.pelvis.rotation.y, pelvisYaw, 10, dt);
    j.spine.rotation.x = damp(j.spine.rotation.x, spineX, blend, dt);
    j.spine.rotation.y = damp(j.spine.rotation.y, spineY, blend, dt);
    j.chest.rotation.x = damp(j.chest.rotation.x, chestX, blend, dt);
    j.chest.rotation.y = damp(j.chest.rotation.y, chestYaw, 12, dt);

    j.rightHip.rotation.x = damp(j.rightHip.rotation.x, rHipX, blend, dt);
    j.leftHip.rotation.x = damp(j.leftHip.rotation.x, lHipX, blend, dt);
    j.rightShin.rotation.x = damp(j.rightShin.rotation.x, rShinX, blend, dt);
    j.leftShin.rotation.x = damp(j.leftShin.rotation.x, lShinX, blend, dt);

    j.rightShoulder.rotation.x = damp(j.rightShoulder.rotation.x, rArmX, blend, dt);
    j.rightShoulder.rotation.z = damp(j.rightShoulder.rotation.z, rArmZ, blend, dt);
    j.rightForearm.rotation.x = damp(j.rightForearm.rotation.x, rForeX, blend, dt);
    j.rightShoulder.rotation.y = damp(j.rightShoulder.rotation.y, attackPose.rShoulderY || 0, 12, dt);
    j.rightForearm.rotation.z = damp(j.rightForearm.rotation.z, attackPose.rForearmZ || 0, 12, dt);
    const wrist = this.rig.sockets?.rightHand;
    if (wrist) {
      wrist.rotation.x = damp(wrist.rotation.x, attackPose.rWristX || 0, 14, dt);
      wrist.rotation.y = damp(wrist.rotation.y, attackPose.rWristY || 0, 14, dt);
      wrist.rotation.z = damp(wrist.rotation.z, attackPose.rWristZ || 0, 14, dt);
    }

    j.leftShoulder.rotation.x = damp(j.leftShoulder.rotation.x, lArmX, blend, dt);
    j.leftShoulder.rotation.z = damp(j.leftShoulder.rotation.z, lArmZ, blend, dt);
    j.leftForearm.rotation.x = damp(j.leftForearm.rotation.x, lForeX, blend, dt);

    if (j.capeSocket) {
      j.capeSocket.rotation.x = damp(j.capeSocket.rotation.x, capeX, 9, dt);
    }
    this._updateSwordTrail(dt);
  }

  dispose() {
    if (this.swordTrail) {
      this.swordTrail.parent?.remove(this.swordTrail);
      this.swordTrail.geometry.dispose();
      this.swordTrail.material.dispose();
    }
  }
}
