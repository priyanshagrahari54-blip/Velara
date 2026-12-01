// =============================================================================
// UTTAR PRADESH MAP GENERATOR — Full state map with cities, highways,
// rivers, landmarks. Replaces grid-based city with geographically accurate
// UP layout. Lucknow at center = player spawn point.
// =============================================================================

import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { UP_CITIES, UP_RIVERS, UP_HIGHWAYS, UP_EXTENT } from './updata.js';
import { buildLandmark } from './landmarks.js';

export { UP_EXTENT };

export function buildUPMap(scene, world, opts = {}) {
  const profile = opts.profile || 'normal';
  const lowTier = profile === 'g560';

  // --- Ground plane (state base) ---
  const groundGeo = new THREE.PlaneGeometry(UP_EXTENT * 2, UP_EXTENT * 2);
  // --- Ground plane (state base) — satellite-like terrain texture ---
  const groundCanvas = document.createElement('canvas');
  groundCanvas.width = groundCanvas.height = 1024;
  const gc = groundCanvas.getContext('2d');
  // Base terrain — green/brown agricultural land
  gc.fillStyle = '#4a5a3a'; gc.fillRect(0, 0, 1024, 1024);
  // Agricultural field patches (different crop colors)
  for (let i = 0; i < 80; i++) {
    const fx = Math.random() * 1024, fy = Math.random() * 1024;
    const fw = 40 + Math.random() * 80, fh = 30 + Math.random() * 60;
    const colors = ['#5a6a4a', '#6a7a5a', '#4a6a3a', '#7a8a5a', '#3a5a2a', '#8a9a6a'];
    gc.fillStyle = colors[Math.floor(Math.random() * colors.length)];
    gc.fillRect(fx, fy, fw, fh);
  }
  // Urban areas (gray patches around city positions)
  for (const city of UP_CITIES) {
    const cx = ((city.x / UP_EXTENT) + 0.5) * 1024;
    const cz = ((city.z / UP_EXTENT) + 0.5) * 1024;
    const r = (city.radius / UP_EXTENT) * 1024 * 1.5;
    const g2 = gc.createRadialGradient(cx, cz, 0, cx, cz, r);
    g2.addColorStop(0, '#6a6a6a');
    g2.addColorStop(0.5, '#5a6a5a');
    g2.addColorStop(1, 'rgba(90,106,74,0)');
    gc.fillStyle = g2;
    gc.fillRect(cx - r, cz - r, r * 2, r * 2);
  }
  // River beds (blue-ish traces)
  for (const river of UP_RIVERS) {
    gc.strokeStyle = '#4a5a6a';
    gc.lineWidth = 4;
    gc.beginPath();
    for (let i = 0; i < river.path.length; i++) {
      const [x, z] = river.path[i];
      const px = ((x / UP_EXTENT) + 0.5) * 1024;
      const py = ((z / UP_EXTENT) + 0.5) * 1024;
      if (i === 0) gc.moveTo(px, py); else gc.lineTo(px, py);
    }
    gc.stroke();
  }
  // Highway traces
  const cityMap2 = {};
  for (const c of UP_CITIES) cityMap2[c.code] = c;
  gc.strokeStyle = '#3a3a3a'; gc.lineWidth = 2;
  for (const hw of UP_HIGHWAYS) {
    const f = cityMap2[hw.from], t = cityMap2[hw.to];
    if (!f || !t) continue;
    gc.beginPath();
    gc.moveTo(((f.x / UP_EXTENT) + 0.5) * 1024, ((f.z / UP_EXTENT) + 0.5) * 1024);
    gc.lineTo(((t.x / UP_EXTENT) + 0.5) * 1024, ((t.z / UP_EXTENT) + 0.5) * 1024);
    gc.stroke();
  }
  // Noise texture for natural terrain feel
  for (let i = 0; i < 5000; i++) {
    const v = Math.floor(Math.random() * 30);
    gc.fillStyle = `rgba(${v},${v+10},${v-5},0.15)`;
    gc.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2);
  }
  const groundTex = new THREE.CanvasTexture(groundCanvas);
  groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping;
  groundTex.repeat.set(1, 1);
  groundTex.colorSpace = THREE.SRGBColorSpace;

  const groundVisualMat = new THREE.MeshStandardMaterial({
    map: groundTex, color: 0x6a7a5a, roughness: 0.92, metalness: 0.02,
  });
  const ground = new THREE.Mesh(groundGeo, groundVisualMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Physics ground body (big box, not plane — raycast vehicles work better)
  const physGroundMat = new CANNON.Material('ground');
  const groundBody = new CANNON.Body({
    mass: 0, material: physGroundMat,
    shape: new CANNON.Box(new CANNON.Vec3(UP_EXTENT, 1, UP_EXTENT)),
    position: new CANNON.Vec3(0, -1, 0),
  });
  world.addBody(groundBody);

  // --- Rivers ---
  const riverMeshes = [];
  for (const river of UP_RIVERS) {
    const points = river.path.map(([x, z]) => new THREE.Vector3(x, 0.02, z));
    const curve = new THREE.CatmullRomCurve3(points);
    const segments = 80;
    const positions = [];
    for (let i = 0; i <= segments; i++) {
      const p = curve.getPoint(i / segments);
      positions.push(p);
    }
    // Build river as a ribbon of connected quads
    const verts = [];
    const indices = [];
    const halfW = river.width / 2;
    for (let i = 0; i <= segments; i++) {
      const p = positions[i];
      const next = positions[Math.min(i + 1, segments)];
      const dir = new THREE.Vector3().subVectors(next, p).normalize();
      const perp = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(halfW);
      verts.push(p.x - perp.x, 0.02, p.z - perp.z);
      verts.push(p.x + perp.x, 0.02, p.z + perp.z);
      if (i < segments) {
        const vi = i * 2;
        indices.push(vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2);
      }
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    rGeo.setIndex(indices);
    rGeo.computeVertexNormals();
    const rMat = new THREE.MeshStandardMaterial({
      color: river.color, roughness: 0.1, metalness: 0.7,
      transparent: true, opacity: 0.75,
    });
    const rMesh = new THREE.Mesh(rGeo, rMat);
    rMesh.receiveShadow = true;
    scene.add(rMesh);
    riverMeshes.push(rMesh);
  }

  // --- Highways (roads between cities) ---
  const cityMap = {};
  for (const c of UP_CITIES) cityMap[c.code] = c;

  const highwayMeshes = [];
  const highwayData = []; // for traffic/navigation

  for (const hw of UP_HIGHWAYS) {
    const from = cityMap[hw.from];
    const to = cityMap[hw.to];
    if (!from || !to) continue;

    // Build road mesh between cities
    const fromPos = new THREE.Vector3(from.x, 0.05, from.z);
    const toPos = new THREE.Vector3(to.x, 0.05, to.z);
    const dist = fromPos.distanceTo(toPos);
    const segments = Math.max(4, Math.floor(dist / 8));
    const curve = new THREE.CatmullRomCurve3([fromPos, toPos]);

    // Simple road strip
    const roadWidth = hw.type === 'expressway' ? 5 : hw.type === 'nh' ? 4 : 3;
    const verts = [];
    const indices = [];
    for (let i = 0; i <= segments; i++) {
      const p = curve.getPoint(i / segments);
      const next = curve.getPoint(Math.min(i + 1, segments) / segments);
      const dir = new THREE.Vector3().subVectors(next, p).normalize();
      const perp = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(roadWidth);
      verts.push(p.x - perp.x, 0.06, p.z - perp.z);
      verts.push(p.x + perp.x, 0.06, p.z + perp.z);
      if (i < segments) {
        const vi = i * 2;
        indices.push(vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2);
      }
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    rg.setIndex(indices);
    rg.computeVertexNormals();
    const roadColor = hw.type === 'expressway' ? 0x3a3a3e : 0x2a2a2e;
    const rmat = new THREE.MeshStandardMaterial({ color: roadColor, roughness: 0.7, metalness: 0.1 });
    const rmesh = new THREE.Mesh(rg, rmat);
    rmesh.receiveShadow = true;
    scene.add(rmesh);
    highwayMeshes.push(rmesh);
    highwayData.push({ from: hw.from, to: hw.to, curve, dist, name: hw.name });
  }

  // --- City clusters (buildings around each city center) ---
  const cityGroups = [];
  let seed = 2026;
  function srand() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

  for (const city of UP_CITIES) {
    const cg = new THREE.Group();
    cg.position.set(city.x, 0, city.z);
    scene.add(cg);

    // City-specific building material
    const bMat = new THREE.MeshStandardMaterial({
      color: city.colors[0], roughness: 0.8, metalness: 0.15,
    });

    // Generate buildings in radial pattern
    const buildingCount = lowTier ? Math.floor(city.buildings * 0.5) : city.buildings;
    for (let i = 0; i < buildingCount; i++) {
      const angle = srand() * Math.PI * 2;
      const dist = srand() * city.radius;
      const bx = Math.cos(angle) * dist;
      const bz = Math.sin(angle) * dist;
      const bw = 3 + srand() * 5;
      const bd = 3 + srand() * 5;
      const bh = 4 + srand() * (city.size === 'metro' ? 40 : city.size === 'city' ? 20 : 10);

      // Building color variant
      const vIdx = Math.floor(srand() * city.colors.length);
      const mat = new THREE.MeshStandardMaterial({
        color: city.colors[vIdx], roughness: 0.75 + srand() * 0.15, metalness: 0.1 + srand() * 0.1,
      });
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
      b.position.set(bx, bh / 2, bz);
      b.castShadow = true;
      b.receiveShadow = true;
      cg.add(b);

      // Windows (simple emissive strips on taller buildings)
      if (bh > 8 && !lowTier) {
        const winMat = new THREE.MeshStandardMaterial({
          color: 0x222233, emissive: 0xffd9a0, emissiveIntensity: 0,
          transparent: true, opacity: 0.7,
        });
        for (let wy = 2; wy < bh - 1; wy += 2) {
          const win = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.8, 0.8, 0.05), winMat);
          win.position.set(0, wy - bh / 2, bd / 2 + 0.03);
          b.add(win);
        }
      }
    }

    // City center — small plaza/clocktower area
    if (!lowTier) {
      const plaza = new THREE.Mesh(
        new THREE.CircleGeometry(city.radius * 0.3, 16),
        new THREE.MeshStandardMaterial({ color: 0x6a6a6e, roughness: 0.8 }),
      );
      plaza.rotation.x = -Math.PI / 2;
      plaza.position.y = 0.1;
      cg.add(plaza);
    }

    // City name floating text (canvas sprite)
    if (!lowTier) {
      const labelCanvas = document.createElement('canvas');
      labelCanvas.width = 256; labelCanvas.height = 64;
      const ctx = labelCanvas.getContext('2d');
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, 256, 64);
      ctx.fillStyle = '#ffd9a0';
      ctx.font = 'bold 24px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(city.name, 128, 28);
      ctx.fillStyle = '#aaa';
      ctx.font = '12px Arial';
      ctx.fillText(city.desc.slice(0, 30), 128, 48);
      const labelTex = new THREE.CanvasTexture(labelCanvas);
      const labelSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex, depthTest: false }));
      labelSprite.position.set(0, city.size === 'metro' ? 35 : 15, 0);
      labelSprite.scale.set(12, 3, 1);
      cg.add(labelSprite);
    }

    // Build landmarks
    if (city.landmarks && !lowTier) {
      for (let li = 0; li < city.landmarks.length; li++) {
        const lm = city.landmarks[li];
        const lmAngle = (li / city.landmarks.length) * Math.PI * 2;
        const lmDist = city.radius * 0.5;
        const lmX = city.x + Math.cos(lmAngle) * lmDist;
        const lmZ = city.z + Math.sin(lmAngle) * lmDist;
        buildLandmark(scene, lm, lmX, lmZ, lmAngle);
      }
    }

    // Street lamps around city
    if (!lowTier) {
      const lampMat = new THREE.MeshStandardMaterial({ color: 0x3a3a3e, roughness: 0.5, metalness: 0.7 });
      const glowMat = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffd9a0, emissiveIntensity: 2 });
      for (let li = 0; li < 8; li++) {
        const la = (li / 8) * Math.PI * 2;
        const lx = Math.cos(la) * city.radius * 0.7;
        const lz = Math.sin(la) * city.radius * 0.7;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4, 6), lampMat);
        pole.position.set(lx, 2, lz); pole.castShadow = true;
        cg.add(pole);
        const glow = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 4), glowMat);
        glow.position.set(lx, 4, lz);
        cg.add(glow);
      }
    }

    cityGroups.push({ city, group: cg });
  }

  // --- Trees scattered between cities (rural areas) ---
  if (!lowTier) {
    const treeMat = new THREE.MeshStandardMaterial({ color: 0x4a6a3a, roughness: 0.8 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.9 });
    const trunkGeo = new THREE.CylinderGeometry(0.2, 0.3, 3, 6);
    const leafGeo = new THREE.SphereGeometry(1.5, 6, 4);
    const treeCount = 200;
    const treeMeshes = [];
    for (let i = 0; i < treeCount; i++) {
      const tx = (srand() - 0.5) * UP_EXTENT * 1.8;
      const tz = (srand() - 0.5) * UP_EXTENT * 1.8;
      // Don't place trees inside cities
      let inCity = false;
      for (const c of UP_CITIES) {
        if (Math.hypot(tx - c.x, tz - c.z) < c.radius + 5) { inCity = true; break; }
      }
      if (inCity) continue;
      // Don't place on rivers
      let onRiver = false;
      for (const r of UP_RIVERS) {
        for (const [rx, rz] of r.path) {
          if (Math.hypot(tx - rx, tz - rz) < r.width) { onRiver = true; break; }
        }
        if (onRiver) break;
      }
      if (onRiver) continue;

      const tg = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 1.5; trunk.castShadow = true;
      const leaves = new THREE.Mesh(leafGeo, treeMat);
      leaves.position.y = 3.5; leaves.castShadow = true;
      leaves.scale.set(1 + srand() * 0.5, 0.8 + srand() * 0.3, 1 + srand() * 0.5);
      tg.add(trunk, leaves);
      tg.position.set(tx, 0, tz);
      scene.add(tg);
      treeMeshes.push(tg);
    }
  }

  // --- Collidable meshes (for raycast/physics) ---
  const collidableMeshes = [];

  // Simple road coordinates for traffic — extract road X/Z lines from highways
  // Traffic system expects arrays of numbers (road center positions)
  const roadX = [];
  const roadZ = [];
  for (const city of UP_CITIES) {
    roadX.push(city.x);
    roadZ.push(city.z);
  }
  // Add highway midpoints as additional road lines
  for (const hw of highwayData) {
    const from = cityMap[hw.from], to = cityMap[hw.to];
    const midX = (from.x + to.x) / 2;
    const midZ = (from.z + to.z) / 2;
    roadX.push(midX);
    roadZ.push(midZ);
  }
  const ROADS = [...roadX.sort((a, b) => a - b), ...roadZ.sort((a, b) => a - b)];

  return {
    cities: UP_CITIES,
    rivers: UP_RIVERS,
    highways: highwayData,
    ROADS,
    EXTENT: UP_EXTENT,
    collidableMeshes,
    groundMat: physGroundMat,
    cityGroups,
    riverMeshes,
    highwayMeshes,
    update() {},
    chunkStats() { return { total: UP_CITIES.length, visible: UP_CITIES.length }; },
    metroPos() { return 0; },
    trafficLightGo() { return true; },
    buildings: UP_CITIES.flatMap(c =>
      Array(c.buildings).fill(0).map((_, i) => ({ x: c.x, z: c.z, topY: 15, size: [6, 15, 6] }))
    ),
    roadMat: groundVisualMat,
    pickups: [], crates: [], coneMeshes: [],
    resetProps() {},
    setPerf() {},
    winGlowMats: [],
  };
}
