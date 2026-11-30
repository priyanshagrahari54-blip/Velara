// =============================================================================
// LOD ENGINE — Level of Detail system for distance-based quality
// Buildings, peds, vehicles, props swap to simpler geometry at distance.
// Eliminates wasted GPU work on far-away objects. Critical for 120fps.
// =============================================================================

import * as THREE from 'three';

export class LODEngine {
  constructor(scene, camera, qualityConfig) {
    this.scene = scene;
    this.camera = camera;
    this.config = qualityConfig;
    this.objects = [];      // { obj, lods: [{dist, mesh, visible}], currentLOD }
    this.updateInterval = 4; // only check every 4th frame (perf)
    this._frameCount = 0;
    this._camPos = new THREE.Vector3();
  }

  /**
   * Register an object with multiple LOD levels.
   * @param {THREE.Object3D} obj - the parent object
   * @param {Array<{dist:number, action:'show'|'hide'|'reduce'}>} levels
   */
  register(obj, levels) {
    this.objects.push({ obj, levels: levels.sort((a, b) => a.dist - b.dist), currentIdx: -1 });
  }

  /**
   * Auto-register all children of a group by distance thresholds.
   * Objects beyond maxDist get hidden entirely.
   */
  registerGroup(group, hideDist = 150, reduceDist = 80) {
    for (const child of group.children) {
      if (child.isMesh || child.isGroup) {
        this.register(child, [
          { dist: 0, action: 'show' },
          { dist: reduceDist, action: 'reduce' },
          { dist: hideDist, action: 'hide' },
        ]);
      }
    }
  }

  /** Register pedestrian meshes — hide far peds */
  registerPedestrians(pedSystem, hideDist = 120) {
    if (!pedSystem || !pedSystem.peds) return;
    for (const ped of pedSystem.peds) {
      if (ped.group) {
        this.register(ped.group, [
          { dist: 0, action: 'show' },
          { dist: hideDist, action: 'hide' },
        ]);
      }
    }
  }

  /** Register vehicles — reduce detail at distance */
  registerVehicles(vehicles, hideDist = 200) {
    for (const v of vehicles) {
      if (v.group) {
        this.register(v.group, [
          { dist: 0, action: 'show' },
          { dist: hideDist, action: 'hide' },
        ]);
      }
    }
  }

  /** Register street life objects */
  registerStreetLife(streetLife, hideDist = 100) {
    if (!streetLife || !streetLife.group) return;
    this.registerGroup(streetLife.group, hideDist, hideDist * 0.6);
  }

  update(dt) {
    this._frameCount++;
    if (this._frameCount % this.updateInterval !== 0) return; // throttle

    this.camera.getWorldPosition(this._camPos);
    const tmp = new THREE.Vector3();
    const viewDist = this.config.viewDist || 200;

    for (const entry of this.objects) {
      entry.obj.getWorldPosition(tmp);
      const dist = tmp.distanceTo(this._camPos);
      // Beyond view distance — hide
      if (dist > viewDist) {
        if (entry.currentIdx !== -2) {
          entry.obj.visible = false;
          entry.currentIdx = -2;
        }
        continue;
      }
      // Find appropriate LOD level
      let targetIdx = 0;
      for (let i = 0; i < entry.levels.length; i++) {
        if (dist >= entry.levels[i].dist) targetIdx = i;
        else break;
      }
      const level = entry.levels[targetIdx];
      if (entry.currentIdx !== targetIdx) {
        if (level.action === 'hide') {
          entry.obj.visible = false;
        } else if (level.action === 'reduce') {
          entry.obj.visible = true;
          // Reduce: disable shadows on far objects
          entry.obj.traverse(c => {
            if (c.isMesh) c.castShadow = false;
          });
        } else {
          entry.obj.visible = true;
          // Full detail: enable shadows
          entry.obj.traverse(c => {
            if (c.isMesh) c.castShadow = true;
          });
        }
        entry.currentIdx = targetIdx;
      }
    }
  }
}
