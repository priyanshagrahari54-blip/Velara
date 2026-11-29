import * as THREE from 'three';

// ---------------------------------------------------------------------------
// VELARA animals — birds (sky) + stray dogs (ground). Visual-only, no physics.
// Birds: flock circles over player, dive + bank on turns. Shared geometry.
// Dogs: wander sidewalks, sniff, sit, chase player briefly. Low-poly boxy.
// ---------------------------------------------------------------------------

const BIRD_COUNT = 8;
const DOG_COUNT = 4;

// ---- shared materials ----
const BIRD_MAT = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7 });
const BIRD_MAT2 = new THREE.MeshStandardMaterial({ color: 0x4a4a4a, roughness: 0.65 });
const DOG_MATS = [
  new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.8 }),
  new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.8 }),
  new THREE.MeshStandardMaterial({ color: 0xc9b89a, roughness: 0.75 }),
  new THREE.MeshStandardMaterial({ color: 0x8a5f3f, roughness: 0.8 }),
];

export class AnimalSystem {
  constructor(scene, getFocus, ROADS, EXTENT) {
    this.scene = scene;
    this.getFocus = getFocus;
    this.ROADS = ROADS;
    this.EXTENT = EXTENT;
    this.birds = [];
    this.dogs = [];
    this._initBirds();
    this._initDogs();
  }

  _initBirds() {
    // single bird = body + 2 wings (pivot at shoulder for flap)
    const bodyGeo = new THREE.ConeGeometry(0.12, 0.5, 5);
    bodyGeo.rotateX(Math.PI / 2); // point forward
    for (let i = 0; i < BIRD_COUNT; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, i % 2 ? BIRD_MAT2 : BIRD_MAT);
      g.add(body);
      const wingGeo = new THREE.BoxGeometry(0.6, 0.02, 0.18);
      wingGeo.translate(0.3, 0, 0); // pivot at inner edge
      const wingL = new THREE.Mesh(wingGeo, BIRD_MAT);
      const wingR = new THREE.Mesh(wingGeo, BIRD_MAT);
      wingR.scale.x = -1;
      g.add(wingL, wingR);
      g.castShadow = false; // too small for shadows
      this.scene.add(g);
      const a = (i / BIRD_COUNT) * Math.PI * 2;
      this.birds.push({
        group: g, wingL, wingR,
        angle: a, radius: 8 + Math.random() * 6,
        height: 28 + Math.random() * 12,
        speed: 0.3 + Math.random() * 0.2,
        flap: Math.random() * 10,
        cx: 0, cz: 0, // flock center follows player
      });
    }
  }

  _initDogs() {
    const bodyGeo = new THREE.BoxGeometry(0.5, 0.3, 0.85);
    const headGeo = new THREE.BoxGeometry(0.3, 0.28, 0.3);
    const legGeo = new THREE.BoxGeometry(0.09, 0.28, 0.09);
    legGeo.translate(0, -0.14, 0); // pivot at top
    const tailGeo = new THREE.BoxGeometry(0.06, 0.06, 0.25);
    tailGeo.translate(0, 0, 0.12);
    for (let i = 0; i < DOG_COUNT; i++) {
      const mat = DOG_MATS[i % DOG_MATS.length];
      const g = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, mat);
      body.position.y = 0.15;
      body.castShadow = true;
      const head = new THREE.Mesh(headGeo, mat);
      head.position.set(0, 0.25, -0.5);
      head.castShadow = true;
      const legs = [];
      for (const [px, pz] of [[0.15, 0.25], [-0.15, 0.25], [0.15, -0.25], [-0.15, -0.25]]) {
        const leg = new THREE.Mesh(legGeo, mat);
        leg.position.set(px, 0.28, pz);
        leg.castShadow = true;
        g.add(leg);
        legs.push(leg);
      }
      // tail pivot
      const tail = new THREE.Mesh(tailGeo, mat);
      tail.position.set(0, 0.22, 0.42);
      tail.castShadow = true;
      g.add(body, head, tail);
      this.scene.add(g);
      // place near random road
      const r = this.ROADS[(Math.random() * this.ROADS.length) | 0];
      const x = r + (Math.random() - 0.5) * 8;
      const z = (Math.random() - 0.5) * 2 * this.EXTENT * 0.8;
      const pos = new THREE.Vector3(x, 0.03, z);
      this.dogs.push({
        group: g, legs, tail,
        pos,
        heading: Math.random() * Math.PI * 2,
        speed: 0, phase: 0,
        state: 'wander', // wander | sniff | sit | chase
        stateT: 2 + Math.random() * 4,
        scanT: 0.5,
      });
      g.position.copy(pos);
    }
  }

  update(dt) {
    const f = this.getFocus();

    // ---- birds: flock circles above player ----
    for (const b of this.birds) {
      // smoothly follow player
      b.cx += (f.x - b.cx) * Math.min(1, dt * 0.15);
      b.cz += (f.z - b.cz) * Math.min(1, dt * 0.15);
      b.angle += b.speed * dt;
      const x = b.cx + Math.cos(b.angle) * b.radius;
      const z = b.cz + Math.sin(b.angle) * b.radius;
      const y = b.height + Math.sin(b.angle * 2) * 1.5;
      b.group.position.set(x, y, z);
      // face direction of travel
      b.group.rotation.y = -b.angle + Math.PI / 2;
      // bank into turn
      b.group.rotation.z = 0.15;
      // flap
      b.flap += dt * 12;
      const flap = Math.sin(b.flap) * 0.5;
      b.wingL.rotation.z = flap;
      b.wingR.rotation.z = -flap;
    }

    // ---- dogs: wander / sniff / sit / chase ----
    for (const d of this.dogs) {
      d.stateT -= dt;
      d.scanT -= dt;
      d.phase += dt * d.speed * 4;

      // state machine
      if (d.stateT <= 0) {
        const r = Math.random();
        if (r < 0.4) { d.state = 'wander'; d.speed = 0.8 + Math.random() * 0.6; d.stateT = 4 + Math.random() * 6; }
        else if (r < 0.7) { d.state = 'sniff'; d.speed = 0; d.stateT = 2 + Math.random() * 3; }
        else { d.state = 'sit'; d.speed = 0; d.stateT = 3 + Math.random() * 4; }
      }

      // chase player if very close (fun interaction)
      const distToPlayer = Math.hypot(d.pos.x - f.x, d.pos.z - f.z);
      if (d.scanT <= 0) {
        d.scanT = 0.3;
        if (distToPlayer < 6 && distToPlayer > 1.5 && d.state !== 'sit') {
          d.state = 'chase'; d.speed = 2.5; d.stateT = 2;
        }
      }

      if (d.state === 'chase') {
        const dx = f.x - d.pos.x, dz = f.z - d.pos.z;
        d.heading = Math.atan2(dx, dz);
        if (distToPlayer < 1.5 || distToPlayer > 12) { d.state = 'wander'; d.speed = 0.8; d.stateT = 3; }
      }

      // move
      if (d.speed > 0) {
        d.pos.x += Math.sin(d.heading) * d.speed * dt;
        d.pos.z += Math.cos(d.heading) * d.speed * dt;
        // bounds
        if (Math.abs(d.pos.x) > this.EXTENT - 5) d.heading = Math.PI - d.heading;
        if (Math.abs(d.pos.z) > this.EXTENT - 5) d.heading = -d.heading;
        // gentle heading drift when wandering
        if (d.state === 'wander') d.heading += (Math.random() - 0.5) * dt * 2;
      }

      // sit pose
      if (d.state === 'sit') {
        d.group.position.set(d.pos.x, 0.03, d.pos.z);
        d.group.rotation.y = d.heading;
        d.tail.rotation.x = -0.4;
        // legs fold
        for (const leg of d.legs) leg.rotation.x = 0;
      } else {
        d.group.position.set(d.pos.x, 0.03, d.pos.z);
        d.group.rotation.y = d.heading;
        // walk animation
        if (d.speed > 0) {
          const amp = Math.min(0.5, d.speed * 0.3);
          d.legs[0].rotation.x = Math.sin(d.phase) * amp;
          d.legs[1].rotation.x = Math.sin(d.phase + Math.PI) * amp;
          d.legs[2].rotation.x = Math.sin(d.phase + Math.PI) * amp;
          d.legs[3].rotation.x = Math.sin(d.phase) * amp;
          d.tail.rotation.x = Math.sin(d.phase * 1.5) * 0.3;
        } else {
          // sniff: head down, tail wag
          for (const leg of d.legs) leg.rotation.x = 0;
          d.tail.rotation.x = Math.sin(d.phase * 3) * 0.4;
        }
      }

      // recycle: too far from player
      if (distToPlayer > 90) {
        const r = this.ROADS[(Math.random() * this.ROADS.length) | 0];
        d.pos.set(r + (Math.random() - 0.5) * 8, 0.03, f.z + (Math.random() - 0.5) * 40);
        d.state = 'wander'; d.speed = 0.8; d.stateT = 4;
      }
    }
  }

  get count() { return { birds: this.birds.length, dogs: this.dogs.length }; }
}
