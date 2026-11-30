// =============================================================================
// INSTANCED RENDER ENGINE — Batch repeated geometries into single draw calls
// Street lamps, bollards, windows, traffic cones → 1 draw call each.
// Reduces draw calls from hundreds to single digits for repeated objects.
// =============================================================================

import * as THREE from 'three';

export class InstancedRenderEngine {
  constructor() {
    this.batches = new Map(); // key -> { mesh, matrices: [], count, maxCount }
  }

  /**
   * Create or get an instanced batch for a geometry+material combo.
   * @param {string} key - unique batch key
   * @param {THREE.BufferGeometry} geo
   * @param {THREE.Material} mat
   * @param {number} maxCount - max instances
   * @returns {THREE.InstancedMesh}
   */
  getBatch(key, geo, mat, maxCount) {
    if (this.batches.has(key)) return this.batches.get(key).mesh;
    const mesh = new THREE.InstancedMesh(geo, mat, maxCount);
    mesh.count = 0;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.batches.set(key, { mesh, matrices: [], count: 0, maxCount, geo, mat });
    return mesh;
  }

  /** Add an instance to a batch */
  addInstance(key, matrix) {
    const batch = this.batches.get(key);
    if (!batch || batch.count >= batch.maxCount) return;
    batch.matrices.push(matrix.clone());
    batch.mesh.setMatrixAt(batch.count, matrix);
    batch.count++;
    batch.mesh.count = batch.count;
    batch.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Add a simple position+rotation+scale instance */
  addInstanceTRS(key, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
    m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
    this.addInstance(key, m);
  }

  /** Finalize all batches and add to scene */
  addToScene(scene) {
    for (const batch of this.batches.values()) {
      if (batch.count > 0) scene.add(batch.mesh);
    }
  }

  /** Update instance visibility based on distance (LOD for instances) */
  updateLOD(camera, hideDist = 150) {
    const camPos = new THREE.Vector3();
    camera.getWorldPosition(camPos);
    const tmpMat = new THREE.Matrix4();
    const tmpPos = new THREE.Vector3();

    for (const batch of this.batches.values()) {
      if (batch.count === 0) continue;
      let visibleCount = 0;
      for (let i = 0; i < batch.count; i++) {
        batch.mesh.getMatrixAt(i, tmpMat);
        tmpPos.setFromMatrixPosition(tmpMat);
        const dist = tmpPos.distanceTo(camPos);
        if (dist < hideDist) {
          // Keep visible — swap to front
          if (visibleCount !== i) {
            batch.mesh.setMatrixAt(visibleCount, tmpMat);
          }
          visibleCount++;
        }
      }
      // Hide excess instances by scaling to 0
      const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
      for (let i = visibleCount; i < batch.count; i++) {
        batch.mesh.setMatrixAt(i, zeroMat);
      }
      batch.mesh.count = Math.max(visibleCount, 1);
      batch.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
