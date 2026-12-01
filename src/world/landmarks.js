// =============================================================================
// UTTAR PRADESH LANDMARKS — Procedural 3D models of iconic UP monuments
// Each landmark is built from simple geometry with distinctive materials.
// Taj Mahal, Bara Imambara, Rumi Darwaza, Kashi Temple, Ram Mandir, etc.
// =============================================================================

import * as THREE from 'three';

// Shared materials
const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf0ede5, roughness: 0.15, metalness: 0.1, envMapIntensity: 1.5 });
const redSandMat = new THREE.MeshStandardMaterial({ color: 0x8a4a3a, roughness: 0.7, metalness: 0.2 });
const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a017, roughness: 0.2, metalness: 0.9, emissive: 0x4a3010, emissiveIntensity: 0.3 });
const stoneMat = new THREE.MeshStandardMaterial({ color: 0x9a8870, roughness: 0.8, metalness: 0.15 });
const templeStone = new THREE.MeshStandardMaterial({ color: 0xc8a878, roughness: 0.6, metalness: 0.2 });
const darkStone = new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.85, metalness: 0.1 });
const waterMat = new THREE.MeshStandardMaterial({ color: 0x4a6a8a, roughness: 0.1, metalness: 0.8, transparent: true, opacity: 0.7 });
const greenMat = new THREE.MeshStandardMaterial({ color: 0x3a6a3a, roughness: 0.8 });

function addMesh(group, geo, mat, x, y, z, rotY = 0, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  if (cast) m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
  return m;
}

// ============================================================
// TAJ MAHAL — White marble mausoleum with dome + 4 minarets
// ============================================================
export function buildTajMahal(scene, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);

  // Raised plinth
  const plinth = addMesh(g, new THREE.BoxGeometry(40, 3, 40), marbleMat, 0, 1.5, 0);

  // Main mausoleum base (square)
  addMesh(g, new THREE.BoxGeometry(20, 8, 20), marbleMat, 0, 7, 0);

  // Drum (cylinder under dome)
  addMesh(g, new THREE.CylinderGeometry(6, 6.5, 3, 24), marbleMat, 0, 12.5, 0);

  // Onion dome
  const domeGeo = new THREE.SphereGeometry(6, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
  addMesh(g, domeGeo, marbleMat, 0, 14, 0);
  // Dome tip (finial)
  addMesh(g, new THREE.ConeGeometry(0.4, 3, 8), goldMat, 0, 18, 0);

  // Four minarets at corners
  for (const [mx, mz] of [[15, 15], [-15, 15], [15, -15], [-15, -15]]) {
    addMesh(g, new THREE.CylinderGeometry(0.8, 1.0, 28, 16), marbleMat, mx, 15, mz);
    // Minaret balcony rings
    for (let h = 8; h < 28; h += 7) {
      addMesh(g, new THREE.CylinderGeometry(1.1, 1.1, 0.5, 16), marbleMat, mx, h, mz);
    }
    // Minaret top
    addMesh(g, new THREE.ConeGeometry(1.0, 2, 12), goldMat, mx, 30, mz);
  }

  // Iwan (arched portal) on each face — simplified as recessed box
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    addMesh(g, new THREE.BoxGeometry(6, 5, 0.3), marbleMat,
      Math.sin(a) * 10, 6, Math.cos(a) * 10, a);
  }

  // Reflecting pool (long water strip facing the Taj)
  const pool = new THREE.Mesh(new THREE.BoxGeometry(8, 0.1, 30), waterMat);
  pool.position.set(0, 0.15, 25);
  g.add(pool);

  // Garden rows (green strips flanking pool)
  addMesh(g, new THREE.BoxGeometry(8, 0.2, 30), greenMat, 8, 0.1, 25, 0, false);
  addMesh(g, new THREE.BoxGeometry(8, 0.2, 30), greenMat, -8, 0.1, 25, 0, false);

  // Gate building (entrance)
  addMesh(g, new THREE.BoxGeometry(24, 6, 2), redSandMat, 0, 3, 42);

  return g;
}

// ============================================================
// BARA IMAMBARA — Grand nawabi complex with labyrinth
// ============================================================
export function buildImambara(scene, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);

  // Central hall (large vaulted structure)
  addMesh(g, new THREE.BoxGeometry(30, 15, 20), stoneMat, 0, 7.5, 0);
  // Central dome
  addMesh(g, new THREE.CylinderGeometry(5, 5.5, 2, 16), stoneMat, 0, 16, 0);
  addMesh(g, new THREE.SphereGeometry(5, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), stoneMat, 0, 17, 0);

  // Two flanking halls
  addMesh(g, new THREE.BoxGeometry(10, 10, 16), stoneMat, 18, 5, 0);
  addMesh(g, new THREE.BoxGeometry(10, 10, 16), stoneMat, -18, 5, 0);

  // Step well (baoli) — stepped structure
  for (let i = 0; i < 5; i++) {
    addMesh(g, new THREE.BoxGeometry(8 - i * 1, 0.5, 8 - i * 1), stoneMat, 0, 0.5 + i * 0.5, 14);
  }

  // Asafi Mosque on the side
  addMesh(g, new THREE.BoxGeometry(14, 8, 10), redSandMat, 20, 4, -12);
  addMesh(g, new THREE.ConeGeometry(2, 3, 12), redSandMat, 20, 10, -12);
  addMesh(g, new THREE.ConeGeometry(2, 3, 12), redSandMat, 15, 10, -12);
  addMesh(g, new THREE.ConeGeometry(2, 3, 12), redSandMat, 25, 10, -12);

  // Bowli (water tank)
  addMesh(g, new THREE.CylinderGeometry(3, 3.5, 1.5, 16), waterMat, -20, 0.5, -12);

  return g;
}

// ============================================================
// RUMI DARWAZA — Ornate Mughal gateway (60ft tall)
// ============================================================
export function buildRumiDarwaza(scene, x, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  scene.add(g);

  // Main gateway body
  addMesh(g, new THREE.BoxGeometry(16, 18, 4), stoneMat, 0, 9, 0);
  // Central arch (cut-out effect with dark box)
  addMesh(g, new THREE.BoxGeometry(5, 10, 4.2), darkStone, 0, 5, 0);
  // Top half-dome
  addMesh(g, new THREE.SphereGeometry(5, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.4), stoneMat, 0, 18, 0);
  // Side turrets
  addMesh(g, new THREE.CylinderGeometry(1.5, 1.8, 18, 12), stoneMat, 8, 9, 0);
  addMesh(g, new THREE.CylinderGeometry(1.5, 1.8, 18, 12), stoneMat, -8, 9, 0);
  // Turret tops
  addMesh(g, new THREE.ConeGeometry(1.8, 2, 12), stoneMat, 8, 19, 0);
  addMesh(g, new THREE.ConeGeometry(1.8, 2, 12), stoneMat, -8, 19, 0);

  return g;
}

// ============================================================
// HUSAINABAD CLOCK TOWER — Victorian Gothic tower
// ============================================================
export function buildClockTower(scene, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);

  // Base
  addMesh(g, new THREE.BoxGeometry(6, 8, 6), stoneMat, 0, 4, 0);
  // Tower shaft
  addMesh(g, new THREE.CylinderGeometry(2, 2.5, 20, 16), stoneMat, 0, 18, 0);
  // Clock chamber
  addMesh(g, new THREE.BoxGeometry(5, 4, 5), stoneMat, 0, 30, 0);
  // Clock faces (4 sides)
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    addMesh(g, new THREE.CircleGeometry(1.2, 16),
      new THREE.MeshStandardMaterial({ color: 0xf0f0e0, emissive: 0xffd700, emissiveIntensity: 0.5 }),
      Math.sin(a) * 2.6, 30, Math.cos(a) * 2.6, a + Math.PI / 2, false);
  }
  // Spire
  addMesh(g, new THREE.ConeGeometry(1.5, 5, 8), stoneMat, 0, 34.5, 0);

  return g;
}

// ============================================================
// KASHI VISHWANATH TEMPLE — Golden spire temple
// ============================================================
export function buildKashiTemple(scene, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);

  // Temple base
  addMesh(g, new THREE.BoxGeometry(14, 6, 14), templeStone, 0, 3, 0);
  // Mandapa (hall)
  addMesh(g, new THREE.BoxGeometry(10, 4, 8), templeStone, 0, 8, 6);
  // Main shrine tower (shikhara) — curvilinear
  for (let i = 0; i < 6; i++) {
    const w = 6 - i * 0.7;
    const h = 3;
    addMesh(g, new THREE.BoxGeometry(w, h, w), templeStone, 0, 10 + i * h, 0);
  }
  // Golden peak (kalasha)
  addMesh(g, new THREE.ConeGeometry(1.2, 3, 12), goldMat, 0, 30, 0);
  addMesh(g, new THREE.SphereGeometry(0.8, 8, 6), goldMat, 0, 32, 0);

  // Flag pole
  addMesh(g, new THREE.CylinderGeometry(0.1, 0.1, 3, 6), goldMat, 0, 34, 0);

  return g;
}

// ============================================================
// VARANASI GHATS — Stepped river bank
// ============================================================
export function buildGhats(scene, x, z, length = 80, riverDir = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = riverDir;
  scene.add(g);

  // Stepped stone bank
  for (let i = 0; i < 6; i++) {
    const w = length;
    const d = 4 - i * 0.3;
    addMesh(g, new THREE.BoxGeometry(w, 0.8, d), stoneMat, 0, 0.4 + i * 0.8, i * 3.5);
  }

  // Small temples and pavilions along the ghats
  for (let i = 0; i < 8; i++) {
    const gx = -length / 2 + i * (length / 8) + 4;
    // Small shrine
    addMesh(g, new THREE.BoxGeometry(3, 2, 3), templeStone, gx, 5.2, 22);
    addMesh(g, new THREE.ConeGeometry(1.5, 2, 8), templeStone, gx, 7.2, 22);
  }

  // Boats (small)
  for (let i = 0; i < 4; i++) {
    const bx = -30 + i * 20;
    const boat = addMesh(g, new THREE.BoxGeometry(3, 0.5, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.7 }), bx, 0.3, 30);
  }

  return g;
}

// ============================================================
// RAM MANDIR — Grand temple at Ayodhya
// ============================================================
export function buildRamMandir(scene, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);

  // Raised platform
  addMesh(g, new THREE.BoxGeometry(28, 2, 28), templeStone, 0, 1, 0);

  // Main temple body
  addMesh(g, new THREE.BoxGeometry(16, 8, 16), templeStone, 0, 6, 0);

  // Three shikharas (towers) — main center + 2 side
  // Main shikhara (tallest)
  for (let i = 0; i < 7; i++) {
    const w = 7 - i * 0.6;
    addMesh(g, new THREE.BoxGeometry(w, 3, w), templeStone, 0, 10 + i * 3, 0);
  }
  addMesh(g, new THREE.ConeGeometry(1.5, 3, 12), goldMat, 0, 33, 0);
  addMesh(g, new THREE.SphereGeometry(1, 8, 6), goldMat, 0, 35, 0);

  // Side shikharas (shorter)
  for (const sx of [8, -8]) {
    for (let i = 0; i < 5; i++) {
      const w = 4 - i * 0.4;
      addMesh(g, new THREE.BoxGeometry(w, 2.5, w), templeStone, sx, 10 + i * 2.5, 0);
    }
    addMesh(g, new THREE.ConeGeometry(1, 2, 8), goldMat, sx, 23.5, 0);
  }

  // Mandapa (entrance hall)
  addMesh(g, new THREE.BoxGeometry(10, 5, 6), templeStone, 0, 6, 12);
  addMesh(g, new THREE.ConeGeometry(3, 3, 8), templeStone, 0, 11, 12);

  // Flag
  addMesh(g, new THREE.CylinderGeometry(0.1, 0.1, 4, 6), goldMat, 0, 38, 0);

  // Perimeter wall
  for (let i = -14; i <= 14; i += 2) {
    addMesh(g, new THREE.BoxGeometry(1, 3, 1), templeStone, i, 1.5, 14);
    addMesh(g, new THREE.BoxGeometry(1, 3, 1), templeStone, i, 1.5, -14);
    addMesh(g, new THREE.BoxGeometry(1, 3, 1), templeStone, 14, 1.5, i);
    addMesh(g, new THREE.BoxGeometry(1, 3, 1), templeStone, -14, 1.5, i);
  }

  return g;
}

// ============================================================
// SANGAM — River confluence at Prayagraj
// ============================================================
export function buildSangam(scene, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);

  // Confluence water area (large flat water surface)
  const water = new THREE.Mesh(new THREE.CircleGeometry(20, 32), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.05;
  g.add(water);

  // Sand bank / island at confluence
  const sand = new THREE.Mesh(new THREE.CircleGeometry(5, 16),
    new THREE.MeshStandardMaterial({ color: 0xc8b890, roughness: 0.9 }));
  sand.rotation.x = -Math.PI / 2;
  sand.position.y = 0.1;
  g.add(sand);

  // Prayer flags / poles around the sangam
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addMesh(g, new THREE.CylinderGeometry(0.08, 0.1, 4, 6),
      new THREE.MeshStandardMaterial({ color: 0x8a6a3a }), Math.cos(a) * 15, 2, Math.sin(a) * 15);
  }

  return g;
}

// ============================================================
// JHANSI FORT — Hilltop fort
// ============================================================
export function buildJhansiFort(scene, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);

  // Hill base
  addMesh(g, new THREE.CylinderGeometry(25, 30, 6, 16),
    new THREE.MeshStandardMaterial({ color: 0x6a5a4a, roughness: 0.9 }), 0, 3, 0);

  // Fort walls (ring of wall segments)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.8 });
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const wx = Math.cos(a) * 22, wz = Math.sin(a) * 22;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(4, 5, 1.5), wallMat);
    seg.position.set(wx, 8, wz);
    seg.rotation.y = -a;
    seg.castShadow = true;
    g.add(seg);
    // Battlement teeth on top
    if (i % 2 === 0) {
      addMesh(g, new THREE.BoxGeometry(1, 1, 1.5), wallMat, wx, 11, wz, -a);
    }
  }

  // Central keep / tower
  addMesh(g, new THREE.BoxGeometry(10, 12, 10), wallMat, 0, 12, 0);
  // Tower battlements
  for (let i = -4; i <= 4; i += 2) {
    addMesh(g, new THREE.BoxGeometry(1, 1, 1), wallMat, i, 18, 5);
    addMesh(g, new THREE.BoxGeometry(1, 1, 1), wallMat, i, 18, -5);
    addMesh(g, new THREE.BoxGeometry(1, 1, 1), wallMat, 5, 18, i);
    addMesh(g, new THREE.BoxGeometry(1, 1, 1), wallMat, -5, 18, i);
  }

  // Flag pole (Rani's flag)
  addMesh(g, new THREE.CylinderGeometry(0.1, 0.12, 8, 8), darkStone, 0, 20, 0);

  // Gate
  addMesh(g, new THREE.BoxGeometry(5, 4, 1.5), darkStone, 0, 6, 22);

  return g;
}

// ============================================================
// AGRA FORT — Red sandstone fort walls
// ============================================================
export function buildAgraFort(scene, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);

  // Fort walls (rectangular)
  const w = 40, d = 30, h = 8;
  const wallMat = redSandMat;
  // 4 walls
  addMesh(g, new THREE.BoxGeometry(w, h, 1.5), wallMat, 0, h/2, d/2);
  addMesh(g, new THREE.BoxGeometry(w, h, 1.5), wallMat, 0, h/2, -d/2);
  addMesh(g, new THREE.BoxGeometry(1.5, h, d), wallMat, w/2, h/2, 0);
  addMesh(g, new THREE.BoxGeometry(1.5, h, d), wallMat, -w/2, h/2, 0);

  // Battlements
  for (let i = -w/2; i <= w/2; i += 2) {
    addMesh(g, new THREE.BoxGeometry(1, 1, 1.8), wallMat, i, h, d/2);
    addMesh(g, new THREE.BoxGeometry(1, 1, 1.8), wallMat, i, h, -d/2);
  }

  // Inner palace buildings
  addMesh(g, new THREE.BoxGeometry(12, 6, 8), wallMat, 5, 3, 0);
  addMesh(g, new THREE.ConeGeometry(2, 3, 8), goldMat, 5, 7.5, 0);

  addMesh(g, new THREE.BoxGeometry(8, 4, 6), marbleMat, -8, 2, 5);
  // Diwan-i-Aam (hall of public audience)
  addMesh(g, new THREE.BoxGeometry(18, 4, 4), wallMat, 0, 2, -8);
  // Arches row
  for (let i = -8; i <= 8; i += 3) {
    addMesh(g, new THREE.BoxGeometry(1.5, 3, 0.5), darkStone, i, 1.5, -8.2);
  }

  // Main gate (Delhi Gate)
  addMesh(g, new THREE.BoxGeometry(6, 5, 2), wallMat, 0, 2.5, d/2 + 1);
  addMesh(g, new THREE.ConeGeometry(2, 2, 8), wallMat, 0, 6.5, d/2 + 1);

  return g;
}

// ============================================================
// AMU GATE — Aligarh Muslim University gateway
// ============================================================
export function buildAMUGate(scene, x, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  scene.add(g);

  // Twin pillars
  for (const px of [3, -3]) {
    addMesh(g, new THREE.BoxGeometry(2, 8, 2), templeStone, px, 4, 0);
    addMesh(g, new THREE.ConeGeometry(1.3, 1.5, 8), templeStone, px, 9, 0);
  }
  // Top arch connecting pillars
  addMesh(g, new THREE.BoxGeometry(10, 1.5, 1.5), templeStone, 0, 8, 0);
  // Sign panel
  addMesh(g, new THREE.BoxGeometry(8, 1, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x4a6a4a }), 0, 5, 0);

  return g;
}

// ============================================================
// KRISHNA TEMPLE — Mathura/Vrindavan temple
// ============================================================
export function buildKrishnaTemple(scene, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);

  // Base
  addMesh(g, new THREE.BoxGeometry(12, 4, 12), templeStone, 0, 2, 0);
  // Main shikhara
  for (let i = 0; i < 5; i++) {
    const w = 6 - i * 0.6;
    addMesh(g, new THREE.BoxGeometry(w, 2.5, w), templeStone, 0, 4 + i * 2.5, 0);
  }
  addMesh(g, new THREE.ConeGeometry(1.2, 2.5, 12), goldMat, 0, 19, 0);
  // Flag
  addMesh(g, new THREE.CylinderGeometry(0.08, 0.1, 2.5, 6), goldMat, 0, 22, 0);

  // Side smaller shrines
  for (const sx of [7, -7]) {
    addMesh(g, new THREE.BoxGeometry(3, 3, 3), templeStone, sx, 1.5, 0);
    addMesh(g, new THREE.ConeGeometry(1.5, 1.5, 6), templeStone, sx, 4, 0);
  }

  return g;
}

// ============================================================
// ISKCON TEMPLE — Vrindavan
// ============================================================
export function buildISKCONTemple(scene, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);

  addMesh(g, new THREE.BoxGeometry(14, 6, 14),
    new THREE.MeshStandardMaterial({ color: 0xd4c8a0, roughness: 0.5 }), 0, 3, 0);
  // Dome
  addMesh(g, new THREE.SphereGeometry(5, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0xe8d8a8, roughness: 0.4 }), 0, 6, 0);
  addMesh(g, new THREE.ConeGeometry(0.8, 2, 8), goldMat, 0, 12, 0);

  // Flag
  addMesh(g, new THREE.CylinderGeometry(0.08, 0.1, 3, 6), goldMat, 0, 14, 0);

  return g;
}

// ============================================================
// GORAKHNATH TEMPLE — Gorakhpur
// ============================================================
export function buildGorakhnathTemple(scene, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);

  addMesh(g, new THREE.BoxGeometry(12, 5, 12), templeStone, 0, 2.5, 0);
  // Shikhara
  for (let i = 0; i < 4; i++) {
    addMesh(g, new THREE.BoxGeometry(5 - i * 0.5, 2.5, 5 - i * 0.5), templeStone, 0, 5 + i * 2.5, 0);
  }
  addMesh(g, new THREE.ConeGeometry(1, 2, 8), goldMat, 0, 16, 0);
  addMesh(g, new THREE.CylinderGeometry(0.1, 0.1, 2, 6), goldMat, 0, 18, 0);

  return g;
}

// ============================================================
// ALLAHABAD FORT — Prayagraj fort (Akbar's fort)
// ============================================================
export function buildAllahabadFort(scene, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);

  const w = 30, d = 20, h = 6;
  addMesh(g, new THREE.BoxGeometry(w, h, 1.5), redSandMat, 0, h/2, d/2);
  addMesh(g, new THREE.BoxGeometry(w, h, 1.5), redSandMat, 0, h/2, -d/2);
  addMesh(g, new THREE.BoxGeometry(1.5, h, d), redSandMat, w/2, h/2, 0);
  addMesh(g, new THREE.BoxGeometry(1.5, h, d), redSandMat, -w/2, h/2, 0);
  // Battlements
  for (let i = -w/2; i <= w/2; i += 2) {
    addMesh(g, new THREE.BoxGeometry(1, 1, 1.8), redSandMat, i, h, d/2);
  }
  // Inner buildings
  addMesh(g, new THREE.BoxGeometry(8, 4, 6), redSandMat, 0, 2, 0);
  // 3 corner towers
  for (const [tx, tz] of [[w/2-1, d/2-1], [-w/2+1, d/2-1], [0, -d/2+1]]) {
    addMesh(g, new THREE.CylinderGeometry(1.5, 1.8, h + 4, 12), redSandMat, tx, (h+4)/2, tz);
    addMesh(g, new THREE.ConeGeometry(1.8, 2, 12), redSandMat, tx, h + 5, tz);
  }

  return g;
}

// ============================================================
// FATEHPUR SIKRI — Buland Darwaza (near Agra)
// ============================================================
export function buildBulandDarwaza(scene, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);

  // Massive gateway
  addMesh(g, new THREE.BoxGeometry(20, 25, 5), redSandMat, 0, 12.5, 0);
  // Central arch
  addMesh(g, new THREE.BoxGeometry(6, 14, 5.2), darkStone, 0, 8, 0);
  // Half-dome top
  addMesh(g, new THREE.SphereGeometry(6, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.35), redSandMat, 0, 25, 0);
  // Side pillars
  for (const px of [9, -9]) {
    addMesh(g, new THREE.CylinderGeometry(1.5, 2, 25, 12), redSandMat, px, 12.5, 0);
    addMesh(g, new THREE.ConeGeometry(2, 2.5, 12), redSandMat, px, 26, 0);
  }
  // Minarets on top
  for (const [mx, mz] of [[5, 1], [-5, 1]]) {
    addMesh(g, new THREE.CylinderGeometry(0.5, 0.6, 6, 8), redSandMat, mx, 28, mz);
    addMesh(g, new THREE.ConeGeometry(0.6, 1, 8), goldMat, mx, 31.5, mz);
  }

  return g;
}

// Master landmark builder — dispatch by landmark name
export function buildLandmark(scene, landmarkName, x, z, rotY = 0) {
  const builders = {
    taj_mahal: () => buildTajMahal(scene, x, z),
    imambara: () => buildImambara(scene, x, z),
    rumi_gate: () => buildRumiDarwaza(scene, x, z, rotY),
    clock_tower: () => buildClockTower(scene, x, z),
    kashi_temple: () => buildKashiTemple(scene, x, z),
    ghats: () => buildGhats(scene, x, z),
    ram_mandir: () => buildRamMandir(scene, x, z),
    sangam: () => buildSangam(scene, x, z),
    jhansi_fort: () => buildJhansiFort(scene, x, z),
    agra_fort: () => buildAgraFort(scene, x, z),
    amu_gate: () => buildAMUGate(scene, x, z, rotY),
    krishna_temple: () => buildKrishnaTemple(scene, x, z),
    iskcon_temple: () => buildISKCONTemple(scene, x, z),
    gorakhnath_temple: () => buildGorakhnathTemple(scene, x, z),
    allahabad_fort: () => buildAllahabadFort(scene, x, z),
    fatehpur_sikri: () => buildBulandDarwaza(scene, x, z),
    sarnath: () => buildSarnathStupa(scene, x, z),
    kanak_bhavan: () => buildKrishnaTemple(scene, x, z), // similar style
    green_park: () => buildStadium(scene, x, z),
    moti_jheel: () => buildPark(scene, x, z),
    augarnath_temple: () => buildKrishnaTemple(scene, x, z),
    jhumka_chowk: () => buildChowk(scene, x, z),
    basti_chowk: () => buildBastiChowk(scene, x, z),
    kabir_dham: () => buildKabirDham(scene, x, z),
    jetavana: () => buildJetavana(scene, x, z),
    devi_patan: () => buildDeviPatan(scene, x, z),
    kapilvastu: () => buildKapilvastu(scene, x, z),
    dargah_bahraich: () => buildDargah(scene, x, z),
  };
  const fn = builders[landmarkName];
  if (fn) return fn();
  return null;
}

// Sarnath Stupa (Dhamek Stupa)
function buildSarnathStupa(scene, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);
  addMesh(g, new THREE.CylinderGeometry(6, 7, 8, 24), templeStone, 0, 4, 0);
  addMesh(g, new THREE.CylinderGeometry(3, 4, 6, 16), templeStone, 0, 11, 0);
  addMesh(g, new THREE.ConeGeometry(2, 3, 12), goldMat, 0, 15.5, 0);
  return g;
}

function buildStadium(scene, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);
  // Oval stadium
  addMesh(g, new THREE.CylinderGeometry(18, 18, 6, 24),
    new THREE.MeshStandardMaterial({ color: 0x6a6a7a, roughness: 0.6 }), 0, 3, 0);
  // Inner field
  addMesh(g, new THREE.CylinderGeometry(14, 14, 0.2, 24), greenMat, 0, 0.1, 0, 0, false);
  return g;
}

function buildPark(scene, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);
  addMesh(g, new THREE.BoxGeometry(30, 0.3, 20), greenMat, 0, 0.15, 0, 0, false);
  // Trees
  for (let i = 0; i < 6; i++) {
    const tx = (Math.random() - 0.5) * 25, tz = (Math.random() - 0.5) * 15;
    addMesh(g, new THREE.CylinderGeometry(0.3, 0.4, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0x4a3a2a }), tx, 2, tz);
    addMesh(g, new THREE.SphereGeometry(2, 8, 6), greenMat, tx, 5, tz);
  }
  return g;
}

function buildChowk(scene, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);
  // Decorative circle
  addMesh(g, new THREE.CylinderGeometry(5, 5, 0.3, 16),
    new THREE.MeshStandardMaterial({ color: 0xc8a868, roughness: 0.5 }), 0, 0.15, 0, 0, false);
  // Central sculpture (jhumka - earring shape)
  addMesh(g, new THREE.ConeGeometry(1, 3, 12), goldMat, 0, 1.5, 0);
  addMesh(g, new THREE.SphereGeometry(0.8, 8, 6), goldMat, 0, 3.5, 0);
  return g;
}

// BASTI CHOWK — sugar cane sculpture with lamps
function buildBastiChowk(scene, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  addMesh(g, new THREE.CylinderGeometry(6, 6, 0.3, 24),
    new THREE.MeshStandardMaterial({ color: 0xa89878, roughness: 0.6 }), 0, 0.15, 0, 0, false);
  addMesh(g, new THREE.CylinderGeometry(0.5, 0.6, 5, 12), stoneMat, 0, 2.5, 0);
  for (let i = 0; i < 3; i++) {
    addMesh(g, new THREE.CylinderGeometry(0.3, 0.35, 1.5, 8),
      new THREE.MeshStandardMaterial({ color: i === 0 ? 0x4a7a3a : 0xa8a060 }),
      Math.sin(i * 0.5) * 0.3, 5 + i * 1.3, Math.cos(i * 0.5) * 0.3);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addMesh(g, new THREE.CylinderGeometry(0.08, 0.1, 3, 6), darkStone, Math.cos(a) * 5.5, 1.5, Math.sin(a) * 5.5);
    addMesh(g, new THREE.SphereGeometry(0.15, 6, 4),
      new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffd9a0, emissiveIntensity: 2 }),
      Math.cos(a) * 5.5, 3.2, Math.sin(a) * 5.5, 0, false);
  }
  return g;
}

// KABIR DHAM — Sant Kabir samadhi (Khalilabad)
function buildKabirDham(scene, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  addMesh(g, new THREE.BoxGeometry(10, 1, 10), templeStone, 0, 0.5, 0);
  addMesh(g, new THREE.CylinderGeometry(3, 3.5, 2, 16), templeStone, 0, 2.5, 0);
  addMesh(g, new THREE.SphereGeometry(3, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), templeStone, 0, 3.5, 0);
  addMesh(g, new THREE.CylinderGeometry(0.1, 0.15, 1, 6), darkStone, 0, 4.5, 0);
  addMesh(g, new THREE.SphereGeometry(0.3, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xff8800, emissive: 0xff6600, emissiveIntensity: 3 }), 0, 5.2, 0);
  for (const [px, pz] of [[4, 4], [-4, 4], [4, -4], [-4, -4]])
    addMesh(g, new THREE.CylinderGeometry(0.3, 0.35, 3, 8), templeStone, px, 2, pz);
  return g;
}

// JETAVANA — Buddhist monastery (Shravasti)
function buildJetavana(scene, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  addMesh(g, new THREE.BoxGeometry(16, 0.5, 16), templeStone, 0, 0.25, 0);
  addMesh(g, new THREE.CylinderGeometry(4, 5, 3, 20), templeStone, 0, 2, 0);
  addMesh(g, new THREE.CylinderGeometry(3, 3.5, 2, 16), templeStone, 0, 4.5, 0);
  addMesh(g, new THREE.SphereGeometry(3, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), templeStone, 0, 5.5, 0);
  addMesh(g, new THREE.BoxGeometry(1, 0.8, 1), templeStone, 0, 8.5, 0);
  for (let i = 0; i < 3; i++)
    addMesh(g, new THREE.CylinderGeometry(1.2 - i * 0.3, 1.2 - i * 0.3, 0.15, 12), goldMat, 0, 9.2 + i * 0.5, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addMesh(g, new THREE.BoxGeometry(2, 1.5, 2), templeStone, Math.cos(a) * 8, 1.25, Math.sin(a) * 8);
  }
  return g;
}

// DEVI PATAN — Shakti Peeth (Gonda)
function buildDeviPatan(scene, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  addMesh(g, new THREE.BoxGeometry(12, 4, 12), templeStone, 0, 2, 0);
  for (let i = 0; i < 5; i++) { const w = 5 - i * 0.6; addMesh(g, new THREE.BoxGeometry(w, 2.5, w), templeStone, 0, 4 + i * 2.5, 0); }
  addMesh(g, new THREE.ConeGeometry(1, 2, 12), goldMat, 0, 18, 0);
  addMesh(g, new THREE.CylinderGeometry(0.08, 0.1, 3, 6), darkStone, 0, 21.5, 0);
  return g;
}

// KAPILVASTU — Buddha's palace (Siddharthnagar)
function buildKapilvastu(scene, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  addMesh(g, new THREE.BoxGeometry(20, 2, 14), templeStone, 0, 1, 0);
  addMesh(g, new THREE.BoxGeometry(14, 6, 8), templeStone, 0, 5, 0);
  for (const dx of [-4, 0, 4]) {
    addMesh(g, new THREE.CylinderGeometry(1.5, 2, 1, 12), templeStone, dx, 8.5, 0);
    addMesh(g, new THREE.SphereGeometry(1.5, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), goldMat, dx, 9.5, 0);
  }
  const buddhaMat = new THREE.MeshStandardMaterial({ color: 0xd4a868, roughness: 0.3, metalness: 0.5 });
  addMesh(g, new THREE.CylinderGeometry(1, 1.2, 2, 12), buddhaMat, 0, 3, -2);
  addMesh(g, new THREE.SphereGeometry(0.8, 12, 8), buddhaMat, 0, 4.5, -2);
  return g;
}

// DARGAH BAHRAICH — Syed Salar Masood dargah
function buildDargah(scene, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  addMesh(g, new THREE.BoxGeometry(14, 1, 14), stoneMat, 0, 0.5, 0);
  addMesh(g, new THREE.BoxGeometry(8, 5, 8), stoneMat, 0, 3.5, 0);
  addMesh(g, new THREE.CylinderGeometry(2.5, 3, 1, 16), stoneMat, 0, 6.5, 0);
  addMesh(g, new THREE.SphereGeometry(2.5, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), stoneMat, 0, 7, 0);
  addMesh(g, new THREE.ConeGeometry(0.3, 1.5, 8), goldMat, 0, 9.5, 0);
  addMesh(g, new THREE.TorusGeometry(0.2, 0.04, 4, 8, Math.PI), goldMat, 0, 10.5, 0);
  for (const [mx, mz] of [[4.5, 4.5], [-4.5, 4.5], [4.5, -4.5], [-4.5, -4.5]]) {
    addMesh(g, new THREE.CylinderGeometry(0.4, 0.5, 7, 10), stoneMat, mx, 4, mz);
    addMesh(g, new THREE.ConeGeometry(0.5, 1.5, 10), goldMat, mx, 8.25, mz);
  }
  return g;
}
