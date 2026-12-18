import * as THREE from 'three';

/** Reusable, low-overhead sparks for sword impacts and shield blocks. */
export class CombatEffects {
  constructor(scene, capacity = 96) {
    this.scene = scene;
    this.capacity = capacity;
    this.cursor = 0;
    this.particles = Array.from({ length: capacity }, () => ({ life: 0, velocity: new THREE.Vector3() }));

    this.positions = new Float32Array(capacity * 3);
    this.colors = new Float32Array(capacity * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    geometry.setDrawRange(0, 0);

    const material = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.13,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.scene.add(this.points);
  }

  spawnSparks(position, color = 0xffca63, count = 12, power = 3.2) {
    const tint = new THREE.Color(color);
    for (let i = 0; i < count; i++) {
      const index = this.cursor;
      this.cursor = (this.cursor + 1) % this.capacity;
      const particle = this.particles[index];
      particle.life = 0.24 + Math.random() * 0.2;
      particle.maxLife = particle.life;
      particle.velocity.set(
        (Math.random() - 0.5) * power,
        Math.random() * power * 0.8,
        (Math.random() - 0.5) * power
      );
      const offset = index * 3;
      this.positions[offset] = position.x + (Math.random() - 0.5) * 0.16;
      this.positions[offset + 1] = position.y + (Math.random() - 0.5) * 0.16;
      this.positions[offset + 2] = position.z + (Math.random() - 0.5) * 0.16;
      this.colors[offset] = tint.r;
      this.colors[offset + 1] = tint.g;
      this.colors[offset + 2] = tint.b;
    }
    this.points.geometry.setDrawRange(0, this.capacity);
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }

  update(dt) {
    let anyAlive = false;
    for (let i = 0; i < this.capacity; i++) {
      const particle = this.particles[i];
      const offset = i * 3;
      if (particle.life <= 0) {
        this.positions[offset + 1] = -10000;
        continue;
      }
      anyAlive = true;
      particle.life -= dt;
      particle.velocity.y -= 6.5 * dt;
      this.positions[offset] += particle.velocity.x * dt;
      this.positions[offset + 1] += particle.velocity.y * dt;
      this.positions[offset + 2] += particle.velocity.z * dt;
      const fade = Math.max(0.12, particle.life / particle.maxLife);
      this.colors[offset] *= fade;
      this.colors[offset + 1] *= fade;
      this.colors[offset + 2] *= fade;
    }
    this.points.visible = anyAlive;
    if (anyAlive) {
      this.points.geometry.attributes.position.needsUpdate = true;
      this.points.geometry.attributes.color.needsUpdate = true;
    }
  }

  dispose() {
    this.scene.remove(this.points);
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}
