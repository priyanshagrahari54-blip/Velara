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
    this.torsoMesh = torso;
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.1, 0.32), hoodM);
    collar.position.set(0, 1.63, 0.01);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.035, 0.02), glowM);
    strip.position.set(0, 1.5, -0.155);

    // === ULTRA FACE ENGINE — full facial structure ===
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 16), skin);
    head.position.y = 1.79;
    head.scale.set(0.95, 1.05, 1.0); // slightly elongated skull
    this.headMesh = head;

    // Sub-face materials
    const eyeWhite = new THREE.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.2 });
    const irisM = new THREE.MeshStandardMaterial({ color: 0x3a6b3a, roughness: 0.15 });
    const pupilM = new THREE.MeshStandardMaterial({ color: 0x0a0a12, roughness: 0.1 });
    const eyelidM = new THREE.MeshStandardMaterial({ color: 0xa67a54, roughness: 0.5 });
    const noseM = new THREE.MeshStandardMaterial({ color: 0xa87858, roughness: 0.55 });
    const lipM = new THREE.MeshStandardMaterial({ color: 0x9a5e44, roughness: 0.6 });
    const teethM = new THREE.MeshStandardMaterial({ color: 0xf0eee8, roughness: 0.3 });
    const browM = new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.5 });
    const cheekM = new THREE.MeshStandardMaterial({ color: 0xb88868, roughness: 0.5, transparent: true, opacity: 0.3 });

    // Eyes — white sphere, iris ring, pupil, upper + lower eyelids
    const mkEye = (ex) => {
      const eg = new THREE.Group();
      const white = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), eyeWhite);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), irisM);
      iris.position.z = 0.02; iris.scale.set(1, 1, 0.5);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 4), pupilM);
      pupil.position.z = 0.024;
      // upper eyelid (partial sphere slice)
      const lidTop = new THREE.Mesh(new THREE.SphereGeometry(0.027, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.4), eyelidM);
      lidTop.scale.set(1, 0.5, 0.8);
      // lower eyelid
      const lidBot = new THREE.Mesh(new THREE.SphereGeometry(0.027, 10, 6, 0, Math.PI * 2, Math.PI * 0.65, Math.PI * 0.35), eyelidM);
      lidBot.scale.set(1, 0.5, 0.8);
      eg.add(white, iris, pupil, lidTop, lidBot);
      eg.position.set(ex, 1.805, 0.125);
      return eg;
    };
    const eyeL = mkEye(0.042);
    const eyeR = mkEye(-0.042);

    // Eyebrows — angled strips
    const browGeo = new THREE.BoxGeometry(0.045, 0.012, 0.008);
    const browL = new THREE.Mesh(browGeo, browM);
    browL.position.set(0.042, 1.83, 0.135);
    browL.rotation.z = -0.08;
    const browR = new THREE.Mesh(browGeo, browM);
    browR.position.set(-0.042, 1.83, 0.135);
    browR.rotation.z = 0.08;

    // Nose — bridge + tip + nostrils
    const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.06, 0.025), noseM);
    noseBridge.position.set(0, 1.78, 0.14);
    const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), noseM);
    noseTip.position.set(0, 1.745, 0.158);
    noseTip.scale.set(1, 0.8, 0.9);
    // nostrils
    const nostrilL = new THREE.Mesh(new THREE.SphereGeometry(0.005, 4, 3), pupilM);
    nostrilL.position.set(0.008, 1.742, 0.165);
    const nostrilR = new THREE.Mesh(new THREE.SphereGeometry(0.005, 4, 3), pupilM);
    nostrilR.position.set(-0.008, 1.742, 0.165);

    // Cheekbones — subtle
    const cheekL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), cheekM);
    cheekL.position.set(0.07, 1.77, 0.1); cheekL.scale.set(0.8, 0.5, 0.6);
    const cheekR = cheekL.clone(); cheekR.position.x = -0.07;

    // Mouth — upper lip, lower lip, teeth
    const lipUpper = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.014, 0.01), lipM);
    lipUpper.position.set(0, 1.752, 0.148);
    const lipLower = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.012, 0.01), lipM);
    lipLower.position.set(0, 1.738, 0.148);
    // teeth strip (visible between lips)
    const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.008, 0.006), teethM);
    teeth.position.set(0, 1.745, 0.148);

    // Jaw / chin — slight protrusion
    const chin = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 4), skin);
    chin.position.set(0, 1.715, 0.12); chin.scale.set(1.2, 0.8, 0.9);

    // Ears — outer + inner ridge
    const mkEar = (ex) => {
      const ear = new THREE.Group();
      const outer = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), skin);
      outer.scale.set(0.5, 1, 0.7);
      const ridge = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.004, 4, 8, Math.PI), skin);
      ridge.position.set(0.005, 0, 0.005);
      ridge.rotation.y = Math.PI / 2;
      ridge.scale.set(0.8, 1, 0.6);
      ear.add(outer, ridge);
      ear.position.set(ex, 1.785, 0.02);
      return ear;
    };
    const earL = mkEar(0.155);
    const earR = mkEar(-0.155);

    // Hair — styled (not just a dome)
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.158, 16, 12), hairM);
    hair.position.set(0, 1.84, 0.0);
    hair.scale.set(1.0, 0.92, 1.05);
    // hair sideburns
    const sideburnL = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.04, 0.03), hairM);
    sideburnL.position.set(0.14, 1.77, 0.05);
    const sideburnR = sideburnL.clone(); sideburnR.position.x = -0.14;

    g.add(pelvis, torso, collar, strip,
      head, eyeL, eyeR,
      browL, browR,
      noseBridge, noseTip, nostrilL, nostrilR,
      cheekL, cheekR,
      lipUpper, lipLower, teeth,
      chin,
      earL, earR,
      hair, sideburnL, sideburnR);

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

    // FULL BODY MOTION — torso bob, head sway, body lean, shoulder counter-rotate
    const bob = Math.sin(this.phase * 2) * speedRatio * 0.04;
    const sway = Math.sin(this.phase) * speedRatio * 0.03;
    const lean = speedRatio * 0.08;

    if (this.torsoMesh) {
      this.torsoMesh.position.y = 1.38 + bob;
      this.torsoMesh.rotation.z = sway;
      this.torsoMesh.rotation.x = lean;
    }
    if (this.headMesh) {
      this.headMesh.position.y = 1.79 + bob * 0.5;
      this.headMesh.rotation.z = -sway * 0.5;
    }
    if (this.armL) this.armL.position.y = 1.58 + bob * 0.3;
    if (this.armR) this.armR.position.y = 1.58 + bob * 0.3;
    if (this.legL) this.legL.position.x = 0.11 + sway * 0.5;
    if (this.legR) this.legR.position.x = -0.11 + sway * 0.5;

    // sync
    this.group.position.set(p.x, p.y - 0.42 + bob * 0.5, p.z);
    this.group.quaternion.set(0, 0, 0, 1);
  }
}
