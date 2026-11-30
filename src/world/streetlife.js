// =============================================================================
// STREET LIFE ENGINE — procedural micro-detail for every sidewalk corner
// Benches, traffic lights, fire hydrants, power poles, mailboxes,
// planters, street signs, newspaper boxes, bollards, manhole covers.
// Each is lightweight geometry — adds richness without draw-call explosion.
// =============================================================================

import * as THREE from 'three';

// Shared materials (one per type — batched)
const MAT = {
  metal: new THREE.MeshStandardMaterial({ color: 0x4a4a52, roughness: 0.4, metalness: 0.8 }),
  darkMetal: new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.5, metalness: 0.7 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.8, metalness: 0.1 }),
  concrete: new THREE.MeshStandardMaterial({ color: 0x6e6e72, roughness: 0.9, metalness: 0.05 }),
  red: new THREE.MeshStandardMaterial({ color: 0xb22222, roughness: 0.6, metalness: 0.3 }),
  yellow: new THREE.MeshStandardMaterial({ color: 0xd4a017, roughness: 0.6, metalness: 0.3 }),
  green: new THREE.MeshStandardMaterial({ color: 0x2d5a2d, roughness: 0.8, metalness: 0.1 }),
  white: new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.5, metalness: 0.2 }),
  glassRed: new THREE.MeshStandardMaterial({ color: 0x440000, emissive: 0xff0000, emissiveIntensity: 0.5, roughness: 0.2 }),
  glassGreen: new THREE.MeshStandardMaterial({ color: 0x003300, emissive: 0x00ff00, emissiveIntensity: 0.5, roughness: 0.2 }),
  glassYellow: new THREE.MeshStandardMaterial({ color: 0x332200, emissive: 0xffaa00, emissiveIntensity: 0.5, roughness: 0.2 }),
};

export function createStreetLife(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const lights = []; // traffic light refs for animation
  let seed = 77777;

  function srand() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

  function addMesh(geo, mat, x, y, z, cast = true) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (cast) m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  }

  // --- BENCH ---
  function mkBench(x, z, rot = 0) {
    const g = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.42), MAT.wood);
    seat.position.y = 0.45; seat.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 0.06), MAT.wood);
    back.position.set(0, 0.7, -0.18); back.castShadow = true;
    // legs
    for (const lx of [-0.7, 0.7]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.36), MAT.darkMetal);
      leg.position.set(lx, 0.22, 0); leg.castShadow = true;
      g.add(leg);
    }
    g.add(seat, back);
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    group.add(g);
  }

  // --- TRAFFIC LIGHT (animated) ---
  function mkTrafficLight(x, z, rot = 0) {
    const g = new THREE.Group();
    // pole
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.5, 8), MAT.darkMetal);
    pole.position.y = 2.25; pole.castShadow = true;
    // arm
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.2), MAT.darkMetal);
    arm.position.set(0, 4.2, 0.4);
    // head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.7, 0.18), MAT.darkMetal);
    head.position.set(0, 3.7, 0.9);
    // light lenses
    const redL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), MAT.glassRed);
    redL.position.set(0, 3.92, 0.99);
    const yellowL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), MAT.glassYellow);
    yellowL.position.set(0, 3.7, 0.99);
    const greenL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), MAT.glassGreen);
    greenL.position.set(0, 3.48, 0.99);
    g.add(pole, arm, head, redL, yellowL, greenL);
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    group.add(g);
    lights.push({ red: MAT.glassRed, yellow: MAT.glassYellow, green: MAT.glassGreen, phase: srand() * 10 });
  }

  // --- FIRE HYDRANT ---
  function mkHydrant(x, z) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.5, 10), MAT.red);
    body.position.y = 0.25; body.castShadow = true;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), MAT.red);
    cap.position.y = 0.52;
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 6), MAT.red);
    nozzle.rotation.z = Math.PI / 2;
    nozzle.position.set(0.15, 0.35, 0);
    g.add(body, cap, nozzle);
    g.position.set(x, 0, z);
    group.add(g);
  }

  // --- POWER POLE ---
  function mkPowerPole(x, z) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 8, 8), MAT.wood);
    pole.position.y = 4; pole.castShadow = true;
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.08), MAT.wood);
    crossbar.position.y = 7;
    // insulators
    for (const ix of [-0.9, 0, 0.9]) {
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.15, 6), MAT.concrete);
      ins.position.set(ix, 7.12, 0);
      g.add(ins);
    }
    g.add(pole, crossbar);
    g.position.set(x, 0, z);
    group.add(g);
  }

  // --- MAILBOX ---
  function mkMailbox(x, z, rot = 0) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.45), MAT.metal);
    box.position.y = 1.2; box.castShadow = true;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.0, 0.07), MAT.wood);
    post.position.y = 0.5;
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.1, 0.08), MAT.red);
    flag.position.set(0.16, 1.3, 0.1);
    g.add(box, post, flag);
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    group.add(g);
  }

  // --- PLANTER ---
  function mkPlanter(x, z) {
    const g = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.32, 0.5, 8), MAT.concrete);
    pot.position.y = 0.25; pot.castShadow = true;
    // bush
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), MAT.green);
    bush.position.y = 0.6; bush.scale.set(1, 0.8, 1);
    g.add(pot, bush);
    g.position.set(x, 0, z);
    group.add(g);
  }

  // --- STREET SIGN ---
  function mkSign(x, z, rot = 0) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.2, 6), MAT.darkMetal);
    pole.position.y = 1.1; pole.castShadow = true;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.03), MAT.yellow);
    plate.position.set(0, 2.05, 0.02);
    g.add(pole, plate);
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    group.add(g);
  }

  // --- NEWSPAPER BOX ---
  function mkNewsBox(x, z, rot = 0) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.45, 0.3), MAT.red);
    box.position.y = 0.55; box.castShadow = true;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.55, 6), MAT.darkMetal);
    post.position.y = 0.27;
    g.add(box, post);
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    group.add(g);
  }

  // --- BOLLARD ---
  function mkBollard(x, z) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.6, 8), MAT.darkMetal);
    m.position.set(x, 0.3, z);
    m.castShadow = true;
    // reflective stripe
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.08, 8), MAT.yellow);
    stripe.position.set(x, 0.35, z);
    group.add(m, stripe);
  }

  // --- MANHOLE COVER ---
  function mkManhole(x, z) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.03, 16), MAT.darkMetal);
    m.position.set(x, 0.02, z);
    m.receiveShadow = true;
    group.add(m);
  }

  // --- SCATTER PLAN ---
  // Place items at deterministic sidewalk positions
  // --- SCATTER PLAN (optimized — fewer objects, more impact) ---
  for (let bx = 1; bx < 7; bx += 2) {
    for (let bz = 1; bz < 7; bz += 2) {
      const cx = -40 + bx * 16 + 8;
      const cz = -40 + bz * 16 + 8;
      const edgeOffset = 5.5;
      for (const [dx, dz] of [[edgeOffset, 0], [0, edgeOffset]]) {
        const px = cx + dx + (srand() - 0.5) * 2;
        const pz = cz + dz + (srand() - 0.5) * 2;
        const r = srand();
        if (r < 0.15) mkBench(px, pz, srand() * Math.PI);
        else if (r < 0.20) mkHydrant(px, pz);
        else if (r < 0.25) mkPlanter(px, pz);
        else if (r < 0.28) mkMailbox(px, pz, srand() * Math.PI);
        else if (r < 0.30) mkSign(px, pz, srand() * Math.PI);
      }
    }
  }

  // Traffic lights at key intersections only
  const intersections = [[0, 0], [16, 0], [-16, 0], [0, 16], [0, -16]];
  for (const [x, z] of intersections) {
    mkTrafficLight(x + 4, z + 4, Math.PI * 0.75);
    mkTrafficLight(x - 4, z - 4, Math.PI * -0.25);
  }

  // Power poles — main road edges only
  for (let i = -1; i <= 1; i++) {
    mkPowerPole(i * 32 + 6, -48);
    mkPowerPole(i * 32 + 6, 48);
  }

  return {
    group,
    lights,
    update(dt, time) {
      // Animate traffic lights — cycle red→green→yellow
      for (const tl of lights) {
        const cycle = (time + tl.phase) % 8;
        if (cycle < 4) { // green
          tl.red.emissiveIntensity = 0.1;
          tl.yellow.emissiveIntensity = 0.1;
          tl.green.emissiveIntensity = 1.5;
        } else if (cycle < 5) { // yellow
          tl.red.emissiveIntensity = 0.1;
          tl.yellow.emissiveIntensity = 1.5;
          tl.green.emissiveIntensity = 0.1;
        } else { // red
          tl.red.emissiveIntensity = 1.5;
          tl.yellow.emissiveIntensity = 0.1;
          tl.green.emissiveIntensity = 0.1;
        }
      }
    },
  };
}
