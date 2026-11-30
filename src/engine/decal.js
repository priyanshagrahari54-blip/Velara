// =============================================================================
// DECAL ENGINE — Surface-projected details
// Bullet holes, blood splatter, scorch marks, tire skid marks, cracks.
// Uses planar projection onto surfaces. Pooled for performance.
// =============================================================================

import * as THREE from 'three';

const MAX_DECALS = 100;

export class DecalEngine {
  constructor(scene) {
    this.scene = scene;
    this.decals = [];
    this.cursor = 0;

    // Pre-generate decal textures
    this.textures = {
      bulletHole: this._makeBulletHoleTex(),
      bloodSplat: this._makeBloodTex(),
      scorch: this._makeScorchTex(),
      crack: this._makeCrackTex(),
    };
  }

  _makeBulletHoleTex() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 64, 64);
    // dark center
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 18);
    g.addColorStop(0, 'rgba(10,10,10,0.95)');
    g.addColorStop(0.4, 'rgba(20,20,20,0.7)');
    g.addColorStop(1, 'rgba(30,30,30,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    // crack lines radiating out
    ctx.strokeStyle = 'rgba(15,15,15,0.6)'; ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(32, 32);
      ctx.lineTo(32 + Math.cos(a) * (15 + Math.random() * 8), 32 + Math.sin(a) * (15 + Math.random() * 8));
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _makeBloodTex() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 64, 64);
    // irregular splatter
    for (let i = 0; i < 20; i++) {
      const x = 32 + (Math.random() - 0.5) * 40;
      const y = 32 + (Math.random() - 0.5) * 40;
      const r = 2 + Math.random() * 8;
      const a = 0.3 + Math.random() * 0.5;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(80,0,0,${a})`);
      g.addColorStop(1, 'rgba(60,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    // center pool
    const cg = ctx.createRadialGradient(32, 32, 0, 32, 32, 12);
    cg.addColorStop(0, 'rgba(90,0,0,0.8)');
    cg.addColorStop(1, 'rgba(70,0,0,0)');
    ctx.fillStyle = cg; ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _makeScorchTex() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 64, 64);
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 24);
    g.addColorStop(0, 'rgba(10,8,5,0.9)');
    g.addColorStop(0.3, 'rgba(20,15,10,0.6)');
    g.addColorStop(0.7, 'rgba(30,25,15,0.2)');
    g.addColorStop(1, 'rgba(40,30,20,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _makeCrackTex() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(10,10,10,0.7)'; ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      let x = 64, y = 64;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let j = 0; j < 8; j++) {
        x += (Math.random() - 0.5) * 20;
        y += (Math.random() - 0.5) * 20;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /** Place a decal on a surface at point with normal */
  place(type, point, normal, size = 0.3, rotation = 0) {
    const tex = this.textures[type];
    if (!tex) return;

    // Recycle old decals
    if (this.decals.length >= MAX_DECALS) {
      const old = this.decals.shift();
      this.scene.remove(old.mesh);
      old.mesh.geometry.dispose();
    }

    const geo = new THREE.PlaneGeometry(size, size);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(point);

    // Orient to surface normal
    const up = new THREE.Vector3(0, 1, 0);
    const quat = new THREE.Quaternion().setFromUnitVectors(up, normal.clone().normalize());
    mesh.quaternion.copy(quat);
    mesh.rotateZ(rotation);

    // Nudge slightly above surface to avoid z-fighting
    mesh.position.addScaledVector(normal, 0.01);

    this.scene.add(mesh);
    this.decals.push({ mesh, life: 30, maxLife: 30 });
  }

  /** Place bullet hole at a raycast hit point */
  bulletHole(point, normal) {
    this.place('bulletHole', point, normal, 0.15 + Math.random() * 0.05, Math.random() * Math.PI);
  }

  /** Place blood splatter */
  bloodSplat(point, normal) {
    this.place('bloodSplat', point, normal, 0.4 + Math.random() * 0.2, Math.random() * Math.PI);
  }

  /** Place scorch mark (explosion/collision) */
  scorch(point, normal, size = 0.8) {
    this.place('scorch', point, normal, size, Math.random() * Math.PI);
  }

  /** Place crack (impact) */
  crack(point, normal, size = 0.5) {
    this.place('crack', point, normal, size, Math.random() * Math.PI);
  }

  update(dt) {
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.life -= dt;
      if (d.life < 3) {
        d.mesh.material.opacity = Math.max(0, d.life / 3);
        d.mesh.material.transparent = true;
      }
      if (d.life <= 0) {
        this.scene.remove(d.mesh);
        d.mesh.geometry.dispose();
        this.decals.splice(i, 1);
      }
    }
  }
}
