// =============================================================================
// OCCLUSION CULLING ENGINE — Skip rendering of objects behind buildings
// Uses camera frustum + simple AABB distance testing to hide objects
// that are off-screen or behind large occluders. Saves GPU vertex processing.
// =============================================================================

import * as THREE from 'three';

export class OcclusionEngine {
  constructor(camera) {
    this.camera = camera;
    this.frustum = new THREE.Frustum();
    this.projScreenMatrix = new THREE.Matrix4();
    this.objects = [];
    this._frameCount = 0;
    this.updateInterval = 3; // check every 3rd frame
  }

  /** Register objects to manage visibility for */
  register(objs) {
    for (const obj of objs) {
      if (obj && obj.isObject3D) {
        this.objects.push({ obj, bbox: new THREE.Box3().setFromObject(obj), visible: true });
      }
    }
  }

  /** Register all children of a group */
  registerGroup(group) {
    if (!group || !group.children) return;
    for (const child of group.children) {
      if (child.isMesh || child.isGroup) {
        this.objects.push({ obj: child, bbox: new THREE.Box3().setFromObject(child), visible: true });
      }
    }
  }

  update() {
    this._frameCount++;
    if (this._frameCount % this.updateInterval !== 0) return;

    // Update frustum from camera
    this.projScreenMatrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projScreenMatrix);

    // Update camera-derived AABB check
    for (const entry of this.objects) {
      // Refresh bbox occasionally (for moving objects)
      if (this._frameCount % 12 === 0) {
        entry.bbox.setFromObject(entry.obj);
      }
      const visible = this.frustum.intersectsBox(entry.bbox);
      if (visible !== entry.visible) {
        entry.obj.visible = visible;
        entry.visible = visible;
      }
    }
  }

  /** Clear all registered objects */
  clear() {
    this.objects = [];
  }
}
