import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as CANNON from 'cannon-es';

// ---------------------------------------------------------------------------
// VELARA player: capsule physics body + articulated hero mesh
// ---------------------------------------------------------------------------

const WALK = 5.0;
const RUN = 9.0;
const JUMP_V = 6.5;

export class Player {
  constructor(scene, world, groundMat, spawn) {
    this.scene = scene;
    this.world = world;

    // ------------------------------------------------------------ physics
    this.physMat = new CANNON.Material('player');
    const body = this.body = new CANNON.Body({
      mass: 78,
      material: this.physMat,
      position: new CANNON.Vec3(spawn.x, spawn.y, spawn.z),
      fixedRotation: true,
      linearDamping: 0.15,
      collisionFilterGroup: 2,
      collisionFilterMask: -1,
    });
    // single sphere — smoother sliding, no edge-catching (two-sphere gap
    // pe atak jata tha). Player spawn ke turant baad movement smooth.
    body.addShape(new CANNON.Sphere(0.5), new CANNON.Vec3(0, 0, 0));
    body.allowSleep = false;
    world.addBody(body);

    this.grounded = false;
    this.phase = 0;
    this.facing = Math.PI;   // match camera initial yaw — no auto-follow drift
    this.speed2d = 0;

    // weapon pose state (driven by WeaponManager via game)
    this.aiming = false;
    this.aimPitch = 0;
    this.gun = null;

    this._buildMesh();
    this.ensureHeroGLB();
    this.group.position.set(spawn.x, spawn.y - 0.42, spawn.z);
    scene.add(this.group);
  }

  _buildMesh() {
    const g = this.group = new THREE.Group();

    const jacket = new THREE.MeshStandardMaterial({ color: 0x23262e, roughness: 0.72, metalness: 0.05 });
    const jeans = new THREE.MeshStandardMaterial({ color: 0x28324a, roughness: 0.85 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xb98a68, roughness: 0.6 });
    const hairM = new THREE.MeshStandardMaterial({ color: 0x121316, roughness: 0.55 });
    const shoe = new THREE.MeshStandardMaterial({ color: 0xd8dde4, roughness: 0.5 });
    const hoodM = new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.85 });
    const glowM = new THREE.MeshBasicMaterial({ color: 0x35e0ff });

    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.24), jeans);
    pelvis.position.y = 1.02;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.28), jacket);
    torso.position.y = 1.38;
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.1, 0.32), hoodM);
    collar.position.set(0, 1.63, 0.01);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.035, 0.02), glowM);
    strip.position.set(0, 1.5, -0.155);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), skin);
    head.position.y = 1.79;
    // FACE: eyes (whites + pupils), nose, mouth, ears
    const eyeWhite = new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.3 });
    const eyePupil = new THREE.MeshStandardMaterial({ color: 0x1a1a2a, roughness: 0.2 });
    const noseM = new THREE.MeshStandardMaterial({ color: 0xa67a54, roughness: 0.6 });
    const lipM = new THREE.MeshStandardMaterial({ color: 0x8a5a44, roughness: 0.7 });
    // left eye
    const eyeLW = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), eyeWhite);
    eyeLW.position.set(0.04, 1.81, 0.13);
    const eyeLP = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), eyePupil);
    eyeLP.position.set(0.04, 1.81, 0.15);
    // right eye
    const eyeRW = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), eyeWhite);
    eyeRW.position.set(-0.04, 1.81, 0.13);
    const eyeRP = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), eyePupil);
    eyeRP.position.set(-0.04, 1.81, 0.15);
    // eyebrows
    const browM = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 });
    const browL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.008, 0.01), browM);
    browL.position.set(0.04, 1.835, 0.14);
    const browR = browL.clone(); browR.position.x = -0.04;
    // nose
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 4), noseM);
    nose.position.set(0, 1.785, 0.16);
    nose.rotation.x = Math.PI / 2;
    // mouth
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.01), lipM);
    mouth.position.set(0, 1.755, 0.15);
    // ears
    const earL = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 4), skin);
    earL.position.set(0.15, 1.79, 0.02); earL.scale.set(0.6, 1, 0.5);
    const earR = earL.clone(); earR.position.x = -0.15;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.158, 14, 10), hairM);
    hair.position.set(0, 1.83, 0.03);
    hair.scale.set(1, 0.95, 1);
    g.add(pelvis, torso, collar, strip, head, eyeLW, eyeLP, eyeRW, eyeRP,
      browL, browR, nose, mouth, earL, earR, hair);

    // arms (pivot at shoulder)
    this.armL = new THREE.Group(); this.armL.position.set(0.27, 1.58, 0);
    this.armR = new THREE.Group(); this.armR.position.set(-0.27, 1.58, 0);
    for (const [arm, side] of [[this.armL, 1], [this.armR, -1]]) {
      const up = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.13), jacket);
      up.position.y = -0.17;
      const fore = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.11), jacket);
      fore.position.y = -0.49;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), skin);
      hand.position.y = -0.68;
      arm.add(up, fore, hand);
      g.add(arm);
    }

    // legs (pivot at hip)
    this.legL = new THREE.Group(); this.legL.position.set(0.11, 1.0, 0);
    this.legR = new THREE.Group(); this.legR.position.set(-0.11, 1.0, 0);
    for (const leg of [this.legL, this.legR]) {
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.42, 0.17), jeans);
      thigh.position.y = -0.21;
      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.4, 0.14), jeans);
      shin.position.y = -0.61;
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.09, 0.3), shoe);
      foot.position.set(0, -0.85, -0.05);
      leg.add(thigh, shin, foot);
      g.add(leg);
    }

    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  }

  // v0.9.0 — factory hero-v2 GLB (user: "character boxy hai"). Joint-pivot
  // rig: ArmL/ArmR/LegL/LegR nodes ke origins joints par hain, isliye现有
  // anim code (this.armR.rotation...) seedha GLB ko chalata hai.
  ensureHeroGLB() {
    if (this._heroTried) return;
    this._heroTried = true;
    const loader = new GLTFLoader();
    loader.load('assets/characters/hero-v2.glb', (gltf) => {
      const m = gltf.scene;
      const N = {};
      m.traverse((o) => {
        N[o.name] = o;
        if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; }
      });
      const need = ['ArmL', 'ArmR', 'LegL', 'LegR', 'Head', 'Torso'];
      if (!need.every((k) => N[k])) return;   // rig incomplete — procedural raho
      // glTF forward -Z hai, procedural body +Z face karti hai → π ghumao
      m.rotation.y = Math.PI;
      this.group.add(m);
      for (const c of this.group.children) {
        if (c !== m) c.visible = false;       // boxy body chhupao
      }
      // ---- LIMB REMAP: purane refs ab GLB joints ----
      this.armL = N.ArmL; this.armR = N.ArmR;
      this.legL = N.LegL; this.legR = N.LegR;
      this.headNode = N.Head; this.torsoNode = N.Torso;
      // gun dobara naye right-arm par (agar pehle se laga tha)
      if (this.gun) {
        const g = this.gun;
        if (g.parent) g.parent.remove(g);
        g.position.set(0, -0.5, 0.03);
        g.rotation.set(-Math.PI / 2, 0, 0);
        this.armR.add(g);
      }
      this.heroGLB = m;
    }, undefined, () => { /* fail = procedural body, koi dikkat nahi */ });
  }

  removeFromWorld() { this.world.removeBody(this.body); }
  addToWorld() { this.world.addBody(this.body); }

  get position() { return this.body.position; }

  /** Attach a weapon mesh to the right hand (null = holstered/none). */
  setGun(gun) {
    if (this.gun) this.armR.remove(this.gun);
    this.gun = gun;
    if (gun) {
      gun.position.set(0, -0.66, -0.03);
      gun.rotation.set(-Math.PI / 2, 0, 0); // barrel along the arm
      this.armR.add(gun);
    }
  }

  /** World-space muzzle position for tracers/flash. */
  getMuzzleWorld(out) {
    if (this.gun && this.gun.userData.muzzle) {
      return this.gun.userData.muzzle.getWorldPosition(out);
    }
    this.armR.getWorldPosition(out);
    return out;
  }

  headPosition(out) {
    return out.set(this.body.position.x, this.body.position.y + 1.35, this.body.position.z);
  }

  respawn(x, y, z) {
    this.body.position.set(x, y, z);
    this.body.velocity.set(0, 0, 0);
  }

  update(dt, input, camYaw) {
    // ground ray (ignores player's own body via collision filters)
    const p = this.body.position;
    const from = new CANNON.Vec3(p.x, p.y, p.z);
    const to = new CANNON.Vec3(p.x, p.y - 0.7, p.z);
    const result = new CANNON.RaycastResult();
    this.world.raycastClosest(from, to, {
      collisionFilterGroup: 4, collisionFilterMask: 1 | 8, skipBackfaces: true,
    }, result);
    this.grounded = result.hasHit;

    // movement basis from camera yaw
    const s = Math.sin(camYaw), c = Math.cos(camYaw);
    // forward = (-sin, 0, -cos), right = (cos, 0, -sin)
    let dx = input.x * c - input.z * s;
    let dz = -input.x * s - input.z * c;
    const len = Math.hypot(dx, dz);
    let vx = 0, vz = 0;
    if (len > 0.01) {
      dx /= len; dz /= len;
      let spd = input.sprint ? RUN : WALK;
      if (this.aiming) spd *= 0.55; // aimed movement is deliberate (hardcore tone)
      vx = dx * spd; vz = dz * spd;
    }
    this.speed2d = Math.hypot(vx, vz);

    const vel = this.body.velocity;
    if (this.grounded) {
      const moving = len > 0.01;
      const k = Math.min(1, dt * (moving ? 14 : 12));  // responsive start + quick stop
      vel.x += (vx - vel.x) * k;
      vel.z += (vz - vel.z) * k;
      if (input.jump) {
        vel.y = JUMP_V;
        this.grounded = false;
      }
    } else {
      const k = Math.min(1, dt * 3.5);   // v0.9.0: air control zyada
      vel.x += (vx - vel.x) * k * 0.5;
      vel.z += (vz - vel.z) * k * 0.5;
    }

    // facing — while aiming, always face the camera direction (strafe)
    {
      const target = this.aiming ? camYaw : (len > 0.01 ? Math.atan2(-dx, -dz) : this.facing);
      let diff = target - this.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facing += diff * Math.min(1, dt * (this.aiming ? 24 : 18));   // v0.9.0: turant face
    }
    this.group.rotation.y = this.facing;

    // animate
    const speedRatio = Math.min(1, this.speed2d / RUN);
    if (this.aiming) {
      // two-hand aim pose: arms raise toward the camera pitch
      const pitch = this.aimPitch || 0;
      this.armR.rotation.x = Math.PI / 2 - pitch * 0.9;
      this.armR.rotation.z = 0.12;
      this.armL.rotation.x = Math.PI / 2 * 0.94 - pitch * 0.8;
      this.armL.rotation.z = -0.35;
      if (this.grounded) {
        this.phase += this.speed2d * dt * 2.35;
        const amp = speedRatio * 0.6;
        this.legL.rotation.x = Math.sin(this.phase) * amp;
        this.legR.rotation.x = Math.sin(this.phase + Math.PI) * amp;
      }
    } else if (this.grounded) {
      this.phase += this.speed2d * dt * 2.35;
      const amp = speedRatio * 0.85;
      this.legL.rotation.x = Math.sin(this.phase) * amp;
      this.legR.rotation.x = Math.sin(this.phase + Math.PI) * amp;
      this.armL.rotation.x = Math.sin(this.phase + Math.PI) * amp * 0.8;
      this.armR.rotation.x = Math.sin(this.phase) * amp * 0.8;
      this.armL.rotation.z = 0;
      this.armR.rotation.z = 0;
    } else {
      this.legL.rotation.x = 0.45;
      this.legR.rotation.x = -0.3;
      this.armL.rotation.x = -0.5;
      this.armR.rotation.x = -0.5;
    }

    // sync
    this.group.position.set(p.x, p.y - 0.42, p.z);
    this.group.quaternion.set(0, 0, 0, 1);
  }
}
