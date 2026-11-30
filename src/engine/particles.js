// =============================================================================
// PARTICLE ENGINE — GPU-efficient visual effects system
// Exhaust smoke, tire smoke, dust, sparks, rain, debris.
// Uses pooled THREE.Points with additive/normal blending + custom shaders.
// =============================================================================

import * as THREE from 'three';

const MAX_PARTICLES = 2000;

// Particle vertex shader — billboards with per-particle size/life
const PARTICLE_VERT = `
  attribute float aSize;
  attribute float aLife;
  attribute float aMaxLife;
  attribute vec3 aVel;
  varying float vLife;
  void main() {
    vLife = aLife / aMaxLife;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (300.0 / -mvPosition.z) * vLife;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

// Particle fragment shader — soft circle with color + fade
const PARTICLE_FRAG = `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vLife;
  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    float d = length(c);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.2, d) * vLife * uOpacity;
    gl_FragColor = vec4(uColor, a);
  }
`;

export class ParticleEngine {
  constructor(scene, lowTier = false) {
    this.scene = scene;
    this.systems = {};
    this.active = !lowTier;
    const S = lowTier ? 0.3 : 1.0; // scale factor for low tiers
    this._init('exhaust', 0x555560, Math.floor(100 * S), THREE.NormalBlending, 0.5);
    this._init('tireSmoke', 0x888890, Math.floor(150 * S), THREE.NormalBlending, 0.6);
    this._init('dust', 0x9a8866, Math.floor(80 * S), THREE.NormalBlending, 0.4);
    this._init('sparks', 0xffaa44, Math.floor(60 * S), THREE.AdditiveBlending, 0.9);
    this._init('rain', 0xaabbdd, Math.floor(200 * S), THREE.NormalBlending, 0.3);
    this._init('debris', 0x444444, Math.floor(50 * S), THREE.NormalBlending, 0.8);
    this._init('blood', 0x8a0000, Math.floor(30 * S), THREE.NormalBlending, 0.7);
    this.active = true;
  }

  _init(name, color, max, blending, opacity) {
    const positions = new Float32Array(max * 3);
    const sizes = new Float32Array(max);
    const lives = new Float32Array(max);
    const maxLives = new Float32Array(max);
    const vels = new Float32Array(max * 3);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geom.setAttribute('aLife', new THREE.BufferAttribute(lives, 1));
    geom.setAttribute('aMaxLife', new THREE.BufferAttribute(maxLives, 1));
    geom.setAttribute('aVel', new THREE.BufferAttribute(vels, 3));
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uOpacity: { value: opacity },
      },
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      transparent: true,
      blending,
      depthWrite: false,
    });
    const points = new THREE.Points(geom, mat);
    points.frustumCulled = false;
    this.scene.add(points);
    this.systems[name] = { points, geom, positions, sizes, lives, maxLives, vels, max, cursor: 0, count: 0 };
  }

  /** Emit particles at a position with velocity and lifetime */
  emit(systemName, opts = {}) {
    const s = this.systems[systemName];
    if (!s) return;
    const { x, y, z, vx = 0, vy = 0, vz = 0, size = 4, life = 1.0, count = 1, spread = 0.5 } = opts;
    for (let i = 0; i < count; i++) {
      const idx = s.cursor;
      s.cursor = (s.cursor + 1) % s.max;
      s.positions[idx * 3] = x + (Math.random() - 0.5) * spread;
      s.positions[idx * 3 + 1] = y + (Math.random() - 0.5) * spread;
      s.positions[idx * 3 + 2] = z + (Math.random() - 0.5) * spread;
      s.vels[idx * 3] = vx + (Math.random() - 0.5) * spread;
      s.vels[idx * 3 + 1] = vy + Math.random() * spread;
      s.vels[idx * 3 + 2] = vz + (Math.random() - 0.5) * spread;
      s.sizes[idx] = size * (0.7 + Math.random() * 0.6);
      s.lives[idx] = life;
      s.maxLives[idx] = life;
      s.count = Math.min(s.count + 1, s.max);
    }
  }

  /** Update all particles — gravity, drag, fade */
  update(dt) {
    if (!this.active) return;
    for (const name in this.systems) {
      const s = this.systems[name];
      const grav = name === 'rain' ? -25 : name === 'sparks' ? -12 : name === 'debris' ? -18 : name === 'blood' ? -15 : -1.5;
      const drag = name === 'rain' ? 0.98 : 0.92;
      let active = false;
      for (let i = 0; i < s.max; i++) {
        if (s.lives[i] <= 0) continue;
        active = true;
        s.lives[i] -= dt;
        s.positions[i * 3] += s.vels[i * 3] * dt;
        s.positions[i * 3 + 1] += s.vels[i * 3 + 1] * dt;
        s.positions[i * 3 + 2] += s.vels[i * 3 + 2] * dt;
        s.vels[i * 3 + 1] += grav * dt;
        s.vels[i * 3] *= drag;
        s.vels[i * 3 + 2] *= drag;
        if (s.lives[i] <= 0) {
          s.positions[i * 3 + 1] = -9999; // hide
        }
      }
      if (active || s.count > 0) {
        s.geom.attributes.position.needsUpdate = true;
        s.geom.attributes.aSize.needsUpdate = true;
        s.geom.attributes.aLife.needsUpdate = true;
        s.geom.attributes.aVel.needsUpdate = true;
        s.geom.computeBoundingSphere();
      }
    }
  }

  setRain(enabled) {
    if (!enabled) {
      const s = this.systems.rain;
      for (let i = 0; i < s.max; i++) { s.lives[i] = 0; s.positions[i*3+1] = -9999; }
      s.geom.attributes.aLife.needsUpdate = true;
      s.geom.attributes.position.needsUpdate = true;
    }
    this._rainOn = enabled;
  }

  emitRain(playerPos) {
    if (!this._rainOn) return;
    const s = this.systems.rain;
    for (let i = 0; i < 3; i++) {
      const idx = s.cursor;
      s.cursor = (s.cursor + 1) % s.max;
      s.positions[idx * 3] = playerPos.x + (Math.random() - 0.5) * 60;
      s.positions[idx * 3 + 1] = playerPos.y + 25 + Math.random() * 10;
      s.positions[idx * 3 + 2] = playerPos.z + (Math.random() - 0.5) * 60;
      s.vels[idx * 3] = -2;
      s.vels[idx * 3 + 1] = -30;
      s.vels[idx * 3 + 2] = -1;
      s.sizes[idx] = 3;
      s.lives[idx] = 1.2;
      s.maxLives[idx] = 1.2;
      s.count = Math.min(s.count + 1, s.max);
    }
  }
}
