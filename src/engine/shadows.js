// =============================================================================
// SHADOW ENGINE — Optimized shadow rendering for 120fps
// - Throttled shadow map updates (every Nth frame, not every frame)
// - Dynamic shadow camera that follows the player (tight frustum)
// - Shadow distance culling (objects beyond shadow range don't cast)
// - Quality-tier aware shadow resolution scaling
// =============================================================================

import * as THREE from 'three';

export class ShadowEngine {
  constructor(scene, sun, camera, qualityConfig) {
    this.scene = scene;
    this.sun = sun;
    this.camera = camera;
    this.config = qualityConfig;
    this.updateInterval = 2;     // update shadow map every 2nd frame
    this._frameCount = 0;
    this._target = new THREE.Vector3();
    this._shadowSize = qualityConfig.shadowMapSize || 1024;
    this._lastShadowPos = new THREE.Vector3();
    this._moveThreshold = 5;     // only update shadow cam if player moved >5m

    // Configure shadow camera tight frustum
    if (sun && sun.shadow && sun.shadow.camera) {
      const sc = sun.shadow.camera;
      sc.left = -80; sc.right = 80;
      sc.top = 80; sc.bottom = -80;
      sc.near = 10; sc.far = 300;
      sc.updateProjectionMatrix();
    }

    // Reduce shadow map size for performance
    if (sun && sun.shadow) {
      sun.shadow.mapSize.set(this._shadowSize, this._shadowSize);
    }
  }

  update(dt, playerPos) {
    this._frameCount++;

    if (!this.sun || !this.sun.shadow) return;

    // Follow player with shadow camera
    let needsUpdate = false;
    if (playerPos) {
      this._target.copy(playerPos);
      if (this._target.distanceTo(this._lastShadowPos) > this._moveThreshold) {
        this._lastShadowPos.copy(this._target);
        const sunDir = new THREE.Vector3();
        this.sun.getWorldPosition(sunDir);
        const dir = sunDir.sub(this._target).normalize();
        this.sun.position.copy(this._target).addScaledVector(dir, 200);
        this.sun.target.position.copy(this._target);
        this.sun.target.updateMatrixWorld();
        needsUpdate = true;
      }
    }

    // Throttled shadow map update — mark dirty so three.js re-renders shadow map
    if (this._frameCount % this.updateInterval === 0 || needsUpdate) {
      this.sun.shadow.needsUpdate = true;
    }

    // Auto-disable shadows on very distant objects every 10 frames
    if (this._frameCount % 10 === 0) {
      const camPos = new THREE.Vector3();
      this.camera.getWorldPosition(camPos);
      this.scene.traverse(obj => {
        if (obj.isMesh && obj.castShadow) {
          const dist = obj.position.distanceTo(camPos);
          if (dist > 120) obj.castShadow = false;
          else if (dist < 100) obj.castShadow = true;
        }
      });
    }
  }

  /** Set shadow quality based on FPS target */
  setQuality(shadowSize, interval) {
    this._shadowSize = shadowSize;
    this.updateInterval = interval;
    if (this.sun && this.sun.shadow) {
      this.sun.shadow.mapSize.set(shadowSize, shadowSize);
      // Force shadow map recreation
      if (this.sun.shadow.map) {
        this.sun.shadow.map.dispose();
        this.sun.shadow.map = null;
      }
    }
  }
}
