import * as THREE from 'three';
import { CharacterAnimator } from './CharacterAnimator.js';
import { CharacterRig } from './CharacterRig.js';
import { dampAngle } from '../utils/math.js';
import { Horse } from './VillageAnimals.js';

export class RemotePlayer {
  constructor(scene, assets, snapshot) {
    this.scene = scene;
    this.assets = assets;
    this.id = snapshot.playerId;
    this.name = snapshot.name || 'Gezgin';
    this.hp = snapshot.hp ?? 100;
    this.maxHp = snapshot.maxHp ?? 100;
    this.rig = new CharacterRig(assets);
    this.scene.add(this.rig.root);
    this.animator = new CharacterAnimator(this.rig);
    this.targetPosition = new THREE.Vector3();
    this.targetYaw = 0;
    this.snapshot = null;
    this.isMounted = false;
    this.mountHorse = null;
    this._lastLabelKey = '';
    this._createNameplate();
    this.applySnapshot(snapshot);
  }

  _createNameplate() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    this.labelCanvas = canvas;
    this.labelContext = canvas.getContext('2d');
    this.labelTexture = new THREE.CanvasTexture(canvas);
    this.nameplate = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.labelTexture, transparent: true, depthWrite: false }));
    this.nameplate.scale.set(2.1, 0.53, 1);
    this.scene.add(this.nameplate);
    this._drawNameplate();
  }

  _drawNameplate() {
    const key = `${this.name}:${this.hp}:${this.maxHp}`;
    if (key === this._lastLabelKey) return;
    this._lastLabelKey = key;
    const ctx = this.labelContext;
    ctx.clearRect(0, 0, this.labelCanvas.width, this.labelCanvas.height);
    ctx.fillStyle = 'rgba(9, 10, 13, 0.82)';
    ctx.fillRect(4, 4, 248, 56);
    ctx.fillStyle = '#e4e8ef';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.name, 128, 27, 232);
    ctx.fillStyle = '#291216';
    ctx.fillRect(36, 38, 184, 10);
    ctx.fillStyle = '#b52936';
    ctx.fillRect(36, 38, 184 * Math.max(0, Math.min(1, this.hp / this.maxHp)), 10);
    this.labelTexture.needsUpdate = true;
  }

  applySnapshot(snapshot) {
    const state = snapshot.state;
    if (!state?.position) return;
    this.name = snapshot.name || this.name;
    this.hp = snapshot.hp ?? this.hp;
    this.maxHp = snapshot.maxHp ?? this.maxHp;
    if (this.snapshot?.state?.classId !== state.classId ||
        this.snapshot?.state?.equipped?.sword !== state.equipped?.sword ||
        this.snapshot?.state?.equipped?.shield !== state.equipped?.shield) {
      this.rig.applyAppearance(state.classId || 'warrior', state.equipped || {});
      this.animator.refreshSwordTrail();
    }
    this.targetPosition.set(state.position.x, state.position.y, state.position.z);
    this.targetYaw = state.rotationY || 0;
    this.snapshot = snapshot;
    this._setMounted(Boolean(state.isMounted));
    this._drawNameplate();
  }

  _setMounted(mounted) {
    if (mounted === this.isMounted) return;
    this.isMounted = mounted;
    if (mounted) {
      const horse = new Horse(this.scene, null, {
        x: this.targetPosition.x,
        z: this.targetPosition.z,
        yaw: this.targetYaw,
        owned: true
      });
      this.mountHorse = horse;
      this.rig.root.removeFromParent();
      horse.root.add(this.rig.root);
      this.rig.root.position.set(0, horse.riderHeight, 0);
      this.rig.root.rotation.set(0, 0, 0);
      this.assets.tryLoadGLTF('horse_quaternius').then((model) => {
        if (model && this.mountHorse === horse) horse.useImportedModel(model, this.assets.getAnimations('horse_quaternius'));
      });
    } else {
      this.rig.root.removeFromParent();
      this.scene.add(this.rig.root);
      this.rig.root.position.copy(this.targetPosition);
      this.rig.root.rotation.y = this.targetYaw;
      this.mountHorse?.dispose?.();
      this.mountHorse?.root.removeFromParent();
      this.mountHorse = null;
    }
  }

  triggerAttack(attackId = 1) {
    const duration = attackId === 3 ? 0.94 : attackId === 2 ? 0.82 : 0.62;
    this.animator.triggerAttack(duration, { id: attackId, power: attackId === 3 ? 1.65 : attackId === 2 ? 1.25 : 1 });
  }

  update(dt, elapsed) {
    if (!this.snapshot) return;
    const state = this.snapshot.state;
    if (this.isMounted && this.mountHorse) {
      this.mountHorse.position.lerp(this.targetPosition, 1 - Math.exp(-18 * dt));
      this.mountHorse.rotationY = dampAngle(this.mountHorse.rotationY, this.targetYaw, 15, dt);
      this.mountHorse.root.rotation.y = this.mountHorse.rotationY;
      this.mountHorse._animate(dt, elapsed, state.speed || 0);
      this.rig.root.position.set(0, this.mountHorse.riderHeight, 0);
      this.rig.root.rotation.set(0, 0, 0);
    } else {
      this.rig.root.position.lerp(this.targetPosition, 1 - Math.exp(-18 * dt));
      this.rig.root.rotation.y = dampAngle(this.rig.root.rotation.y, this.targetYaw, 15, dt);
    }
    this.rig.root.visible = this.hp > 0;
    this.animator.setGuarding(Boolean(state.isGuarding));
    this.animator.update(dt, elapsed, {
      speed: state.speed || 0,
      isRunning: Boolean(state.isRunning),
      isGrounded: state.isGrounded !== false,
      verticalVelocity: 0,
      mounted: Boolean(state.isMounted)
    });
    const worldPosition = this.rig.root.getWorldPosition(new THREE.Vector3());
    this.nameplate.position.set(worldPosition.x, worldPosition.y + 2.55, worldPosition.z);
  }

  dispose() {
    this.animator.dispose();
    this.nameplate.removeFromParent();
    this.nameplate.material.map.dispose();
    this.nameplate.material.dispose();
    this.rig.root.removeFromParent();
    this.mountHorse?.dispose?.();
    this.mountHorse?.root.removeFromParent();
    this.mountHorse = null;
  }
}
