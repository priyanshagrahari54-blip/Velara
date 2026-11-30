// =============================================================================
// ROOFTOP DETAIL ENGINE — Procedural rooftop clutter
// Water tanks, satellite dishes, antennas, HVAC units, rooftop fences,
// solar panels, billboards on roof. Makes skyline visually rich from above.
// =============================================================================

import * as THREE from 'three';

const MAT = {
  metal: new THREE.MeshStandardMaterial({ color: 0x6a6a72, roughness: 0.4, metalness: 0.8 }),
  darkMetal: new THREE.MeshStandardMaterial({ color: 0x333338, roughness: 0.5, metalness: 0.7 }),
  white: new THREE.MeshStandardMaterial({ color: 0xc8c8cc, roughness: 0.7, metalness: 0.2 }),
  copper: new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.5, metalness: 0.6 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x1a2a3a, roughness: 0.15, metalness: 0.9 }),
  rust: new THREE.MeshStandardMaterial({ color: 0x8a4a2a, roughness: 0.8, metalness: 0.3 }),
  concrete: new THREE.MeshStandardMaterial({ color: 0x6e6e72, roughness: 0.9, metalness: 0.05 }),
};

export function createRooftopDetails(scene, buildings) {
  const group = new THREE.Group();
  scene.add(group);
  let seed = 424242;
  function srand() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

  function addMesh(geo, mat, x, y, z, rot = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = rot;
    m.castShadow = true;
    group.add(m);
    return m;
  }

  // Water tank (cylinder on legs)
  function mkWaterTank(x, y, z, scale = 1) {
    const g = new THREE.Group();
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.6 * scale, 0.6 * scale, 1.2 * scale, 10), MAT.rust);
    tank.position.y = 0.6 * scale; tank.castShadow = true;
    for (const lx of [-0.4, 0.4]) for (const lz of [-0.4, 0.4]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08 * scale, 0.5 * scale, 0.08 * scale), MAT.darkMetal);
      leg.position.set(lx * scale, 0.25 * scale, lz * scale);
      g.add(leg);
    }
    g.add(tank);
    g.position.set(x, y, z);
    group.add(g);
  }

  // Satellite dish
  function mkDish(x, y, z) {
    const g = new THREE.Group();
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.4), MAT.white);
    dish.rotation.x = Math.PI;
    dish.position.y = 0.5; dish.castShadow = true;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.8, 6), MAT.darkMetal);
    pole.position.y = 0.4;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 4), MAT.metal);
    arm.position.set(0, 0.35, 0.15); arm.rotation.x = 0.6;
    g.add(dish, pole, arm);
    g.position.set(x, y, z);
    g.rotation.y = srand() * Math.PI * 2;
    group.add(g);
  }

  // Antenna (vertical rods with crossbars)
  function mkAntenna(x, y, z) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 2.5, 6), MAT.darkMetal);
    pole.position.y = 1.25; pole.castShadow = true;
    // crossbars
    for (let i = 0; i < 3; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.6 - i * 0.15, 0.03, 0.03), MAT.metal);
      bar.position.y = 0.8 + i * 0.5;
      g.add(bar);
    }
    g.add(pole);
    g.position.set(x, y, z);
    group.add(g);
  }

  // HVAC unit (box with fan grille)
  function mkHVAC(x, y, z) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 0.8), MAT.metal);
    box.position.y = 0.3; box.castShadow = true;
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.05, 12), MAT.darkMetal);
    fan.rotation.x = Math.PI / 2;
    fan.position.set(0, 0.3, 0.42);
    g.add(box, fan);
    g.position.set(x, y, z);
    group.add(g);
  }

  // Solar panel array
  function mkSolar(x, y, z) {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.8), MAT.glass);
      panel.position.set(i * 1.7 - 1.7, 0.15, 0);
      panel.rotation.x = -0.3; panel.castShadow = true;
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.15, 0.05), MAT.metal);
      stand.position.set(i * 1.7 - 1.7, 0.075, 0.3);
      g.add(panel, stand);
    }
    g.position.set(x, y, z);
    group.add(g);
  }

  // Rooftop fence (low railing)
  function mkRailing(x, y, z, w, d) {
    for (let i = -w/2; i <= w/2; i += 0.5) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.4, 0.04), MAT.darkMetal);
      post.position.set(x + i, y + 0.2, z - d/2);
      group.add(post);
    }
  }

  // Scatter details on building rooftops
  // We use the building list positions from city generation
  if (buildings && buildings.length) {
    for (const b of buildings) {
      if (!b.topY || !b.size) continue;
      const cx = b.x, cz = b.z, ty = b.topY;
      const w = b.size[0] || 8, d = b.size[2] || 8;
      const r = srand();
      if (r < 0.3) mkWaterTank(cx + (srand() - 0.5) * w * 0.5, ty, cz + (srand() - 0.5) * d * 0.5, 0.8 + srand() * 0.6);
      if (srand() < 0.35) mkHVAC(cx + (srand() - 0.5) * w * 0.5, ty, cz + (srand() - 0.5) * d * 0.5);
      if (srand() < 0.2) mkDish(cx + (srand() - 0.5) * w * 0.5, ty, cz + (srand() - 0.5) * d * 0.5);
      if (srand() < 0.25) mkAntenna(cx + (srand() - 0.5) * w * 0.5, ty + 0.5, cz + (srand() - 0.5) * d * 0.5);
      if (srand() < 0.15) mkSolar(cx + (srand() - 0.5) * w * 0.3, ty, cz + (srand() - 0.5) * d * 0.3);
      if (srand() < 0.2) mkRailing(cx, ty, cz, w * 0.7, d * 0.7);
    }
  }

  return { group, count: group.children.length };
}
