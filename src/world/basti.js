// =============================================================================
// BASTI CITY — Full detailed recreation of Basti, Uttar Pradesh
// Real areas: Pakke Bazar, Gandhi Nagar, Chhawani, Station Road,
// Court Area, Bhadeshwar Nath Temple, Chando Tal, Jama Masjid,
// Kateshwar Park, Ahmath Pull, Ganeshpur, Makhauda Dham
// =============================================================================

import * as THREE from 'three';

// Basti-specific materials
const bastiMat = {
  shop: new THREE.MeshStandardMaterial({ color: 0x8a7a5a, roughness: 0.7, metalness: 0.15 }),
  residential: new THREE.MeshStandardMaterial({ color: 0x9a8a6a, roughness: 0.8, metalness: 0.1 }),
  commercial: new THREE.MeshStandardMaterial({ color: 0x7a7a5a, roughness: 0.6, metalness: 0.2 }),
  temple: new THREE.MeshStandardMaterial({ color: 0xc8a878, roughness: 0.6, metalness: 0.2 }),
  mosque: new THREE.MeshStandardMaterial({ color: 0x6a8a7a, roughness: 0.7, metalness: 0.15 }),
  park: new THREE.MeshStandardMaterial({ color: 0x3a6a2a, roughness: 0.9, metalness: 0.05 }),
  water: new THREE.MeshStandardMaterial({ color: 0x3a5a7a, roughness: 0.1, metalness: 0.7, transparent: true, opacity: 0.7 }),
  road: new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.7, metalness: 0.1 }),
  sidewalk: new THREE.MeshStandardMaterial({ color: 0x6a6a6e, roughness: 0.8 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xd4a017, roughness: 0.2, metalness: 0.9, emissive: 0x4a3010, emissiveIntensity: 0.3 }),
  stone: new THREE.MeshStandardMaterial({ color: 0x9a8870, roughness: 0.8, metalness: 0.15 }),
  darkStone: new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.85, metalness: 0.1 }),
  red: new THREE.MeshStandardMaterial({ color: 0x8a4a3a, roughness: 0.7, metalness: 0.2 }),
  white: new THREE.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.5, metalness: 0.15 }),
  treeTrunk: new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.9 }),
  treeLeaf: new THREE.MeshStandardMaterial({ color: 0x3a5a2a, roughness: 0.8 }),
  glowLamp: new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffd9a0, emissiveIntensity: 2.5 }),
  lampPole: new THREE.MeshStandardMaterial({ color: 0x3a3a3e, roughness: 0.5, metalness: 0.7 }),
};

function box(w, h, d, mat, x, y, z, rotY = 0, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.rotation.y = rotY;
  if (shadow) { m.castShadow = true; m.receiveShadow = true; }
  return m;
}

function cyl(r1, r2, h, mat, x, y, z, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat);
  m.position.set(x, y, z); m.castShadow = true;
  return m;
}

function sphere(r, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), mat);
  m.position.set(x, y, z); m.castShadow = true;
  return m;
}

function cone(r, h, mat, x, y, z, seg = 12) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat);
  m.position.set(x, y, z); m.castShadow = true;
  return m;
}

// Procedural building with windows
function building(w, h, d, mat, x, z, hasWindows = true) {
  const g = new THREE.Group();
  const body = box(w, h, d, mat, x, h/2, z);
  g.add(body);
  // Windows on front face
  if (hasWindows && h > 4) {
    const winMat = new THREE.MeshStandardMaterial({
      color: 0x222233, emissive: 0xffd9a0, emissiveIntensity: 0,
      transparent: true, opacity: 0.6,
    });
    const floors = Math.floor(h / 2.5);
    for (let f = 0; f < floors; f++) {
      for (let i = 0; i < Math.floor(w / 2); i++) {
        const win = box(0.8, 1, 0.1, winMat,
          x - w/2 + 1.5 + i * 2, 2 + f * 2.5, z + d/2 + 0.05, 0, false);
        g.add(win);
      }
    }
  }
  // Flat roof detail
  if (h > 5) {
    g.add(box(w + 0.2, 0.2, d + 0.2, bastiMat.darkStone, x, h + 0.1, z, 0, false));
  }
  return g;
}

// Shop with awning
function shop(w, d, mat, x, z, awningColor = 0x8a2f2f) {
  const g = new THREE.Group();
  g.add(box(w, 3.5, d, mat, x, 1.75, z));
  // Awning
  const awnMat = new THREE.MeshStandardMaterial({ color: awningColor, roughness: 0.6 });
  g.add(box(w, 0.1, 0.8, awnMat, x, 3.0, z + d/2 + 0.3, 0, false));
  // Signboard
  const signMat = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.5 });
  g.add(box(w * 0.8, 0.5, 0.05, signMat, x, 3.2, z + d/2 + 0.05, 0, false));
  // Window display
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1a1a22, roughness: 0.1, metalness: 0.8 });
  g.add(box(w * 0.7, 1.5, 0.05, glassMat, x, 1.0, z + d/2 + 0.05, 0, false));
  return g;
}

// Tree
function tree(x, z, scale = 1) {
  const g = new THREE.Group();
  const trunk = cyl(0.15 * scale, 0.25 * scale, 3 * scale, bastiMat.treeTrunk, x, 1.5 * scale, z, 6);
  const leaves = sphere(1.5 * scale, bastiMat.treeLeaf, x, 4 * scale, z);
  leaves.scale.y = 0.8;
  g.add(trunk, leaves);
  return g;
}

// Street lamp
function lamp(x, z) {
  const g = new THREE.Group();
  g.add(cyl(0.06, 0.08, 4, bastiMat.lampPole, x, 2, z, 6));
  g.add(sphere(0.15, bastiMat.glowLamp, x, 4, z));
  return g;
}

// Road segment
function road(w, l, x, z, rotY = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), bastiMat.road);
  m.rotation.x = -Math.PI / 2;
  m.rotation.z = rotY;
  m.position.set(x, 0.05, z);
  m.receiveShadow = true;
  return m;
}

// Sidewalk
function sidewalk(w, l, x, z) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), bastiMat.sidewalk);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.08, z);
  m.receiveShadow = true;
  return m;
}

export function buildBastiCity(scene, originX = 180, originZ = 215) {
  const g = new THREE.Group();
  g.position.set(originX, 0, originZ);
  scene.add(g);

  // === ROAD NETWORK (real Basti street layout) ===
  // Main roads: Station Road, Pakke Bazar Road, Court Road, Hospital Road
  // Cross roads connecting areas

  // Station Road (main E-W road through center)
  g.add(road(60, 6, 0, 0));
  g.add(sidewalk(60, 1.5, 0, -3.5));
  g.add(sidewalk(60, 1.5, 0, 3.5));

  // Pakke Bazar Road (N-S through market)
  g.add(road(6, 80, 0, 0));
  g.add(sidewalk(1.5, 80, -3.5, 0));
  g.add(sidewalk(1.5, 80, 3.5, 0));

  // Court Road (N-S, east side)
  g.add(road(5, 80, 20, 0));

  // Hospital Road (E-W, north)
  g.add(road(60, 5, 0, -25));

  // Temple Road (E-W, south to Bhadeshwar Nath)
  g.add(road(40, 5, -5, 25));

  // Connecting lanes
  g.add(road(5, 20, -15, -10));
  g.add(road(5, 20, 15, 10));
  g.add(road(20, 4, 10, -15));
  g.add(road(20, 4, -10, 15));

  // === AREA 1: PAKKE BAZAR (Central Market) ===
  // Dense shops along both sides of the market road
  for (let i = -30; i <= 30; i += 4) {
    // East side shops
    const colors = [0x8a2f2f, 0x2f5a8a, 0x3f6b4a, 0x8a7a3a, 0x6a3a6a];
    const c = colors[Math.abs(i) % colors.length];
    g.add(shop(3.5, 4, bastiMat.shop, 2.5, i, c));
    // West side shops
    g.add(shop(3.5, 4, bastiMat.shop, -2.5, i + 2, colors[Math.abs(i+2) % colors.length]));
  }

  // === AREA 2: GANDHI NAGAR (Residential + commercial mix) ===
  // Located NE area
  for (let i = 0; i < 12; i++) {
    const bx = 8 + (i % 4) * 6;
    const bz = -15 + Math.floor(i / 4) * 6;
    const bh = 4 + Math.random() * 6;
    g.add(building(4, bh, 4, bastiMat.residential, bx, bz));
  }
  // Gandhi Nagar market shops
  for (let i = 0; i < 4; i++) {
    g.add(shop(4, 5, bastiMat.commercial, 8 + i * 6, -18, [0x2f5a8a, 0x8a2f2f, 0x3f6b4a, 0x8a7a3a][i]));
  }

  // === AREA 3: CHHAWANI (Historic area — 1857 memorial) ===
  // Located NW
  g.add(building(8, 5, 6, bastiMat.red, -20, -20));  // Historic building
  // Shaheed Smarak (Martyrs Memorial)
  g.add(cyl(0.3, 0.4, 6, bastiMat.darkStone, -20, -15, 0));
  g.add(sphere(0.5, bastiMat.gold, -20, -12, 0));
  // Peepal tree (where martyrs were hanged)
  g.add(tree(-18, -18, 1.5));
  g.add(tree(-22, -18, 1.3));
  // Memorial plaque
  g.add(box(2, 1, 0.2, bastiMat.stone, -20, -19.5, 0, 0, false));

  // === AREA 4: STATION ROAD (Near Basti Railway Station) ===
  // Located far west
  // Railway station building
  g.add(building(12, 4, 8, bastiMat.commercial, -25, 0));
  // Station platform
  g.add(box(12, 0.5, 3, bastiMat.sidewalk, -25, 0.25, 5, 0, false));
  // Clock tower at station
  g.add(cyl(1.5, 1.8, 8, bastiMat.stone, -25, 8, -2));
  g.add(box(3, 2, 3, bastiMat.stone, -25, 13, -2));
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.6, 12),
      new THREE.MeshStandardMaterial({ color: 0xf0f0e0, emissive: 0xffd700, emissiveIntensity: 0.5 }));
    face.position.set(-25 + Math.sin(a) * 1.6, 13, -2 + Math.cos(a) * 1.6);
    face.rotation.y = a;
    g.add(face);
  }
  g.add(cone(1.2, 2, bastiMat.stone, -25, 15, -2));
  // Shops along station road
  for (let i = 0; i < 6; i++) {
    g.add(shop(3, 4, bastiMat.shop, -18 + i * 3, -2.5, [0x8a2f2f, 0x2f5a8a, 0x3f6b4a][i % 3]));
  }

  // === AREA 5: COURT AREA (District Court) ===
  // Located east
  g.add(building(14, 6, 10, bastiMat.white, 25, 0));  // Court building
  // Court gate
  g.add(cyl(0.5, 0.6, 5, bastiMat.stone, 20, 2.5, 2));
  g.add(cyl(0.5, 0.6, 5, bastiMat.stone, 20, 2.5, -2));
  g.add(box(8, 1, 1, bastiMat.stone, 20, 5.5, 0, 0, false));
  // Court compound trees
  g.add(tree(22, 5));
  g.add(tree(28, -5));
  g.add(tree(22, -5));
  g.add(tree(28, 5));

  // === AREA 6: BHADESHWAR NATH TEMPLE (Shiva Temple) ===
  // Located south, on banks of Kuwana river
  const templeG = new THREE.Group();
  templeG.position.set(-10, 0, 28);
  // Temple base
  templeG.add(box(10, 3, 10, bastiMat.temple, 0, 1.5, 0));
  // Shikhara (5 tiers)
  for (let i = 0; i < 5; i++) {
    const w = 4 - i * 0.5;
    templeG.add(box(w, 2, w, bastiMat.temple, 0, 3 + i * 2, 0));
  }
  // Kalasha (golden pot on top)
  templeG.add(cone(0.8, 1.5, bastiMat.gold, 0, 14, 0));
  templeG.add(sphere(0.6, bastiMat.gold, 0, 15.5, 0));
  // Nandi bull (simplified)
  templeG.add(box(1.5, 1, 2.5, bastiMat.darkStone, 3, 0.5, 4));
  // Temple flag
  templeG.add(cyl(0.06, 0.08, 3, bastiMat.darkStone, 0, 16, 0, 6));
  // Mandapa (entrance hall)
  templeG.add(box(6, 3, 4, bastiMat.temple, 0, 1.5, 7));
  // Steps
  for (let i = 0; i < 3; i++) {
    templeG.add(box(6 - i, 0.3, 1, bastiMat.stone, 0, 0.15 + i * 0.3, 10 + i, 0, false));
  }
  g.add(templeG);

  // === AREA 7: CHANDO TAAL (Lake) ===
  // Located SE
  const lakeG = new THREE.Group();
  lakeG.position.set(15, 0, 20);
  // Lake surface
  const lakeMesh = new THREE.Mesh(new THREE.CircleGeometry(8, 24), bastiMat.water);
  lakeMesh.rotation.x = -Math.PI / 2;
  lakeMesh.position.y = 0.1;
  lakeG.add(lakeMesh);
  // Lake border stones
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    lakeG.add(sphere(0.3, bastiMat.stone, Math.cos(a) * 8, 0.2, Math.sin(a) * 8));
  }
  // Picnic huts around lake
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    lakeG.add(box(2, 2.5, 2, bastiMat.residential, Math.cos(a) * 10, 0, Math.sin(a) * 10));
  }
  // Trees around lake
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    lakeG.add(tree(Math.cos(a) * 11, Math.sin(a) * 11));
  }
  g.add(lakeG);

  // === AREA 8: JAMA MASJID (Mosque) ===
  const mosqueG = new THREE.Group();
  mosqueG.position.set(-12, 0, -8);
  // Mosque building
  mosqueG.add(box(10, 5, 8, bastiMat.mosque, 0, 2.5, 0));
  // Central dome
  mosqueG.add(cyl(2, 2.5, 1, bastiMat.white, 0, 5.5, 0));
  mosqueG.add(sphere(2, bastiMat.white, 0, 6, 0));
  // 2 minarets
  for (const mx of [4, -4]) {
    mosqueG.add(cyl(0.4, 0.5, 8, bastiMat.mosque, mx, 4, 0, 10));
    mosqueG.add(cone(0.5, 1.5, bastiMat.gold, mx, 8.5, 0, 10));
  }
  // Crescent on dome
  mosqueG.add(cone(0.2, 0.8, bastiMat.gold, 0, 8.5, 0, 8));
  // Entry arch
  mosqueG.add(box(3, 3, 0.3, bastiMat.darkStone, 0, 1.5, 4.2));
  g.add(mosqueG);

  // === AREA 9: KATESHWAR PARK (City Park) ===
  const parkG = new THREE.Group();
  parkG.position.set(10, 0, -25);
  // Park ground
  const parkGround = new THREE.Mesh(new THREE.PlaneGeometry(20, 15), bastiMat.park);
  parkGround.rotation.x = -Math.PI / 2;
  parkGround.position.y = 0.1;
  parkGround.receiveShadow = true;
  parkG.add(parkGround);
  // Park pathway
  parkG.add(box(1, 0.1, 15, bastiMat.sidewalk, 0, 0.12, 0, 0, false));
  // Park benches
  for (let i = -5; i <= 5; i += 5) {
    parkG.add(box(1.5, 0.4, 0.5, bastiMat.treeTrunk, 3, 0.2, i, 0, false));
    parkG.add(box(1.5, 0.4, 0.5, bastiMat.treeTrunk, -3, 0.2, i, 0, false));
  }
  // Park trees
  parkG.add(tree(-8, -5, 1.2));
  parkG.add(tree(-8, 5, 1.1));
  parkG.add(tree(8, -5, 1.3));
  parkG.add(tree(8, 5, 1.0));
  // Children's play area (simple slide)
  parkG.add(box(1, 2, 1, bastiMat.red, 0, 1, -5));
  parkG.add(box(3, 0.1, 1, bastiMat.red, 1.5, 1.8, -5, 0, false));
  // Fountain in park center
  parkG.add(cyl(1, 1.2, 0.5, bastiMat.stone, 0, 0.25, 0, 12));
  parkG.add(cyl(0.1, 0.15, 1.5, bastiMat.stone, 0, 1.25, 0, 6));
  parkG.add(sphere(0.3, bastiMat.water, 0, 2, 0));
  g.add(parkG);

  // === AREA 10: AHMATH PULL (Bridge/Crossing area) ===
  // Located south on river
  g.add(box(8, 1, 4, bastiMat.stone, 0, 0.5, 22));  // Bridge
  g.add(box(1, 2, 4, bastiMat.stone, -3, 1, 22));
  g.add(box(1, 2, 4, bastiMat.stone, 3, 1, 22));
  // Shops near the pull
  g.add(shop(3, 4, bastiMat.shop, 6, 25, 0x2f5a8a));
  g.add(shop(3, 4, bastiMat.shop, -6, 25, 0x8a2f2f));

  // === MAKHAUDA DHAM (Religious site — King Dashrath's Yagya Bhoomi) ===
  const mkG = new THREE.Group();
  mkG.position.set(-25, 0, 30);
  // Yagya Shala (sacrificial hall)
  mkG.add(box(8, 3, 8, bastiMat.temple, 0, 1.5, 0));
  // 4 pillars around yagya kund
  for (const [px, pz] of [[3, 3], [-3, 3], [3, -3], [-3, -3]]) {
    mkG.add(cyl(0.3, 0.35, 4, bastiMat.stone, px, 2, pz, 8));
  }
  // Yagya Kund (fire pit)
  mkG.add(cyl(0.8, 1, 0.5, bastiMat.darkStone, 0, 0.25, 0, 12));
  // Small temple
  mkG.add(box(4, 2.5, 4, bastiMat.temple, 0, 1.25, 6));
  mkG.add(cone(1.5, 2, bastiMat.gold, 0, 3.5, 6));
  g.add(mkG);

  // === RESIDENTIAL AREAS (scattered houses) ===
  // North residential
  for (let i = 0; i < 10; i++) {
    const bx = -25 + (i % 5) * 5;
    const bz = -30 + Math.floor(i / 5) * 5;
    g.add(building(3, 3 + Math.random() * 2, 3, bastiMat.residential, bx, bz, false));
  }
  // South residential
  for (let i = 0; i < 8; i++) {
    const bx = 20 + (i % 4) * 5;
    const bz = 30 + Math.floor(i / 4) * 5;
    g.add(building(3.5, 3.5 + Math.random() * 2, 3.5, bastiMat.residential, bx, bz, false));
  }
  // East residential
  for (let i = 0; i < 6; i++) {
    const bx = 30 + (i % 3) * 5;
    const bz = -5 + Math.floor(i / 3) * 5;
    g.add(building(3, 4 + Math.random() * 3, 3, bastiMat.residential, bx, bz));
  }

  // === STREET FURNITURE ===
  // Lamps along main roads
  for (let i = -25; i <= 25; i += 10) {
    g.add(lamp(i, 4));
    g.add(lamp(i, -4));
  }
  for (let i = -35; i <= 35; i += 10) {
    g.add(lamp(4, i));
    g.add(lamp(-4, i));
  }

  // === TREES (greenery along roads) ===
  for (let i = -25; i <= 25; i += 8) {
    g.add(tree(i + 5, 5, 0.8));
    g.add(tree(i - 5, -5, 0.8));
  }

  // === KWANO RIVER (small river through south of Basti) ===
  const riverPts = [
    [-30, 18], [-20, 20], [-10, 22], [0, 22], [10, 22], [20, 20], [30, 18],
  ];
  const riverVerts = [];
  const riverIdx = [];
  for (let i = 0; i < riverPts.length - 1; i++) {
    const [x1, z1] = riverPts[i];
    const [x2, z2] = riverPts[i + 1];
    const dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const perpX = -dz / len * 2;
    const perpZ = dx / len * 2;
    const vBase = riverVerts.length / 3;
    riverVerts.push(x1 - perpX, 0.06, z1 - perpZ, x1 + perpX, 0.06, z1 + perpZ);
    riverVerts.push(x2 - perpX, 0.06, z2 - perpZ, x2 + perpX, 0.06, z2 + perpZ);
    riverIdx.push(vBase, vBase + 1, vBase + 2, vBase + 1, vBase + 3, vBase + 2);
  }
  const rGeo = new THREE.BufferGeometry();
  rGeo.setAttribute('position', new THREE.Float32BufferAttribute(riverVerts, 3));
  rGeo.setIndex(riverIdx);
  const rMesh = new THREE.Mesh(rGeo, bastiMat.water);
  rMesh.receiveShadow = true;
  g.add(rMesh);

  // River bank vegetation
  for (let i = 0; i < 8; i++) {
    const [bx, bz] = riverPts[Math.floor(Math.random() * riverPts.length)];
    g.add(tree(bx + (Math.random() - 0.5) * 4, bz + 3 + Math.random() * 2, 0.6));
  }

  // === CITY NAME SIGN ===
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 256; signCanvas.height = 64;
  const sctx = signCanvas.getContext('2d');
  sctx.fillStyle = 'rgba(0,0,0,0.7)';
  sctx.fillRect(0, 0, 256, 64);
  sctx.fillStyle = '#ffd9a0';
  sctx.font = 'bold 28px Arial';
  sctx.textAlign = 'center';
  sctx.fillText('BASTI', 128, 30);
  sctx.fillStyle = '#aaa';
  sctx.font = '12px Arial';
  sctx.fillText('Sugar Belt — NH-30 Hub', 128, 50);
  const signTex = new THREE.CanvasTexture(signCanvas);
  const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex, depthTest: false }));
  sign.position.set(0, 15, 0);
  sign.scale.set(10, 2.5, 1);
  g.add(sign);

  return { group: g, count: g.children.length };
}
