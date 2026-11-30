// =============================================================================
// VEHICLE DEFORMATION ENGINE — crash damage that warps mesh geometry
// On collision impact, nearby vertices of the car body are displaced inward.
// Creates realistic dent/deformation without needing pre-made damage models.
// =============================================================================

import * as THREE from 'three';

export class DeformationEngine {
  constructor() {
    this.registered = new Map(); // vehicle -> { meshes: [], originalPositions: [] }
  }

  /** Register a vehicle's body meshes for deformation tracking */
  register(vehicleGroup, bodyMeshes) {
    const data = { meshes: [], impacts: [] };
    for (const mesh of bodyMeshes) {
      if (!mesh || !mesh.geometry || !mesh.geometry.attributes.position) continue;
      const pos = mesh.geometry.attributes.position;
      const original = new Float32Array(pos.array.length);
      original.set(pos.array);
      data.meshes.push({ mesh, original, minImpactDist: Infinity });
    }
    this.registered.set(vehicleGroup, data);
  }

  /** Apply deformation at a world-space impact point */
  impact(vehicleGroup, worldPoint, force = 0.3, radius = 0.8) {
    const data = this.registered.get(vehicleGroup);
    if (!data) return;
    const localPoint = vehicleGroup.worldToLocal(worldPoint.clone());
    for (const entry of data.meshes) {
      const { mesh, original } = entry;
      const pos = mesh.geometry.attributes.position;
      const count = pos.count;
      const v = new THREE.Vector3();
      for (let i = 0; i < count; i++) {
        v.fromBufferAttribute(pos, i);
        const d = v.distanceTo(localPoint);
        if (d > radius) continue;
        const factor = 1 - d / radius;
        const dent = factor * factor * force;
        // Push vertex toward impact direction (inward dent)
        const dir = localPoint.clone().sub(v).normalize();
        v.addScaledVector(dir, dent * 0.3);
        // Add some random crumple
        v.x += (Math.random() - 0.5) * dent * 0.15;
        v.y += (Math.random() - 0.5) * dent * 0.1;
        v.z += (Math.random() - 0.5) * dent * 0.15;
        // Clamp to not go too far from original
        const ox = original[i * 3], oy = original[i * 3 + 1], oz = original[i * 3 + 2];
        const maxOffset = 0.25;
        v.x = THREE.MathUtils.clamp(v.x, ox - maxOffset, ox + maxOffset);
        v.y = THREE.MathUtils.clamp(v.y, oy - maxOffset, oy + maxOffset);
        v.z = THREE.MathUtils.clamp(v.z, oz - maxOffset, oz + maxOffset);
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      pos.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
      entry.minImpactDist = Math.min(entry.minImpactDist, localPoint.length());
    }
    data.impacts.push({ point: localPoint.clone(), force, time: performance.now() });
  }

  /** Get total damage level 0-1 */
  getDamageLevel(vehicleGroup) {
    const data = this.registered.get(vehicleGroup);
    if (!data || data.impacts.length === 0) return 0;
    return Math.min(data.impacts.length * 0.1, 1.0);
  }

  /** Reset deformation (repair) */
  repair(vehicleGroup) {
    const data = this.registered.get(vehicleGroup);
    if (!data) return;
    for (const entry of data.meshes) {
      const pos = entry.mesh.geometry.attributes.position;
      pos.array.set(entry.original);
      pos.needsUpdate = true;
      entry.mesh.geometry.computeVertexNormals();
    }
    data.impacts = [];
  }
}
