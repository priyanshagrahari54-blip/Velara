// =============================================================================
// NORMAL MAP ENGINE — Procedural surface detail without extra geometry
// Generates tangent-space normal maps from canvas noise patterns.
// Every surface gets micro-detail: bumps, cracks, rivets, pores, grain.
// =============================================================================

import * as THREE from 'three';

/**
 * Create a canvas-based normal map texture.
 * @param {number} w - width
 * @param {number} h - height
 * @param {function(ctx,w,h):Uint8ClampedArray} heightFn - returns height array
 * @param {number} strength - normal strength (0.5-3.0)
 * @returns {THREE.CanvasTexture}
 */
function createNormalMap(w, h, heightFn, strength = 1.0) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  const heights = heightFn(ctx, w, h);
  // Sobel filter to convert heightmap → normal map
  const imgData = ctx.createImageData(w, h);
  const data = imgData.data;
  const idx = (x, y) => ((y + h) % h) * w + ((x + w) % w); // wrap
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const hl = heights[idx(x - 1, y)];
      const hr = heights[idx(x + 1, y)];
      const hu = heights[idx(x, y - 1)];
      const hd = heights[idx(x, y + 1)];
      const dx = (hl - hr) * strength;
      const dy = (hu - hd) * strength;
      const len = Math.sqrt(dx * dx + dy * dy + 1);
      const nx = dx / len, ny = dy / len, nz = 1 / len;
      const i = (y * w + x) * 4;
      data[i] = (nx * 0.5 + 0.5) * 255;
      data[i + 1] = (ny * 0.5 + 0.5) * 255;
      data[i + 2] = (nz * 0.5 + 0.5) * 255;
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function rand(seed) { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

/** Asphalt normal map — gravel + cracks + potholes */
export function asphaltNormal(strength = 2.0) {
  return createNormalMap(256, 256, (ctx, w, h) => {
    const heights = new Float32Array(w * h);
    // base gravel
    for (let i = 0; i < w * h; i++) heights[i] = Math.random() * 0.3;
    // larger bumps
    for (let i = 0; i < 80; i++) {
      const cx = Math.floor(Math.random() * w), cy = Math.floor(Math.random() * h);
      const r = 2 + Math.floor(Math.random() * 6);
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const d = Math.sqrt(dx * dx + dy * dy) / r;
        if (d > 1) continue;
        const x = (cx + dx + w) % w, y = (cy + dy + h) % h;
        heights[y * w + x] += (1 - d) * (Math.random() * 0.4 + 0.2);
      }
    }
    // cracks
    for (let i = 0; i < 10; i++) {
      let x = Math.floor(Math.random() * w), y = Math.floor(Math.random() * h);
      for (let j = 0; j < 20; j++) {
        heights[y * w + x] -= 0.5;
        x += Math.floor((Math.random() - 0.5) * 4);
        y += Math.floor((Math.random() - 0.5) * 4);
        x = (x + w) % w; y = (y + h) % h;
      }
    }
    return heights;
  }, strength);
}

/** Concrete sidewalk normal map — slab joints + cracks + pores */
export function concreteNormal(strength = 1.5) {
  return createNormalMap(256, 256, (ctx, w, h) => {
    const heights = new Float32Array(w * h);
    // fine grain pores
    for (let i = 0; i < w * h; i++) heights[i] = Math.random() * 0.15;
    // slab joints (deep grooves)
    const slab = 64;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const nearJointX = Math.min(x % slab, slab - (x % slab));
      const nearJointY = Math.min(y % slab, slab - (y % slab));
      if (nearJointX < 3) heights[y * w + x] -= 0.6 * (3 - nearJointX) / 3;
      if (nearJointY < 3) heights[y * w + x] -= 0.6 * (3 - nearJointY) / 3;
    }
    // cracks
    for (let i = 0; i < 5; i++) {
      let x = Math.floor(Math.random() * w), y = Math.floor(Math.random() * h);
      for (let j = 0; j < 15; j++) {
        heights[y * w + x] -= 0.4;
        x += Math.floor((Math.random() - 0.5) * 3);
        y += Math.floor((Math.random() - 0.5) * 3);
        x = (x + w) % w; y = (y + h) % h;
      }
    }
    return heights;
  }, strength);
}

/** Brick wall normal map — brick pattern + mortar grooves */
export function brickNormal(strength = 2.0) {
  return createNormalMap(256, 256, (ctx, w, h) => {
    const heights = new Float32Array(w * h);
    const bw = 32, bh = 16, mortar = 2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const row = Math.floor(y / bh);
      const offset = (row % 2) * (bw / 2);
      const bx = (x + offset) % bw;
      const by = y % bh;
      const nearMortarX = Math.min(bx, bw - bx);
      const nearMortarY = Math.min(by, bh - by);
      if (nearMortarX < mortar || nearMortarY < mortar) {
        heights[y * w + x] = 0.1;
      } else {
        heights[y * w + x] = 0.4 + Math.random() * 0.2;
      }
    }
    return heights;
  }, strength);
}

/** Metal panel normal map — rivets + panel lines */
export function metalPanelNormal(strength = 1.8) {
  return createNormalMap(256, 256, (ctx, w, h) => {
    const heights = new Float32Array(w * h);
    // flat base with slight grain
    for (let i = 0; i < w * h; i++) heights[i] = 0.3 + Math.random() * 0.05;
    // panel lines
    for (let y = 0; y < h; y++) {
      heights[y * w + 32] -= 0.3;
      heights[y * w + 128] -= 0.3;
      heights[y * w + 224] -= 0.3;
    }
    for (let x = 0; x < w; x++) {
      heights[64 * w + x] -= 0.3;
      heights[192 * w + x] -= 0.3;
    }
    // rivets
    for (let ry = 0; ry < 4; ry++) for (let rx = 0; rx < 4; rx++) {
      const cx = 32 + rx * 64, cy = 32 + ry * 64;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > 3) continue;
        const x = (cx + dx + w) % w, y = (cy + dy + h) % h;
        heights[y * w + x] += (1 - d / 3) * 0.5;
      }
    }
    return heights;
  }, strength);
}

/** Human skin normal map — pores + subtle bumps */
export function skinNormal(strength = 0.8) {
  return createNormalMap(128, 128, (ctx, w, h) => {
    const heights = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) heights[i] = Math.random() * 0.1;
    // larger pore clusters
    for (let i = 0; i < 200; i++) {
      const cx = Math.floor(Math.random() * w), cy = Math.floor(Math.random() * h);
      heights[cy * w + cx] += Math.random() * 0.2;
    }
    // wrinkles (subtle lines)
    for (let i = 0; i < 8; i++) {
      let x = Math.floor(Math.random() * w), y = Math.floor(Math.random() * h);
      for (let j = 0; j < 30; j++) {
        heights[y * w + x] -= 0.15;
        x += Math.floor((Math.random() - 0.5) * 2);
        y += Math.floor((Math.random() - 0.5) * 2);
        x = (x + w) % w; y = (y + h) % h;
      }
    }
    return heights;
  }, strength);
}

/** Fabric/cloth normal map — weave pattern */
export function fabricNormal(strength = 1.2) {
  return createNormalMap(128, 128, (ctx, w, h) => {
    const heights = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      heights[y * w + x] = (Math.sin(x * 0.8) * 0.5 + 0.5) * 0.3 + (Math.sin(y * 0.8) * 0.5 + 0.5) * 0.3;
    }
    return heights;
  }, strength);
}
