// =============================================================================
// NIGHT LIFE ENGINE — Night-time city atmosphere
// Window light flicker, neon sign pulsing, street lamp bloom pulses,
// apartment window random on/off, rooftop beacon lights.
// =============================================================================

import * as THREE from 'three';

export class NightLifeEngine {
  constructor(env, cityGlowMats) {
    this.env = env;
    this.glowMats = cityGlowMats || [];
    this.flickerWindows = [];
    this.beacons = [];
    this._seed = 91827;
  }

  /** Register an emissive material to flicker */
  registerFlicker(mat, opts = {}) {
    this.flickerWindows.push({
      mat,
      baseIntensity: mat.emissiveIntensity || 1.0,
      flickerChance: opts.flickerChance || 0.001,
      flickerDur: opts.flickerDur || 0.15,
      pulseFreq: opts.pulseFreq || 0,
      pulseAmp: opts.pulseAmp || 0,
      _t: 0,
      _flickerT: 0,
    });
  }

  /** Add a rotating beacon light on a rooftop */
  addBeacon(scene, x, y, z, color = 0xff2233) {
    const light = new THREE.PointLight(color, 5, 30, 2);
    light.position.set(x, y, z);
    scene.add(light);
    // Small emissive sphere
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 6, 4),
      new THREE.MeshBasicMaterial({ color }),
    );
    sphere.position.set(x, y, z);
    scene.add(sphere);
    this.beacons.push({ light, sphere, color, phase: Math.random() * 10 });
  }

  update(dt, time, isNight) {
    const nightFactor = isNight ? 1 : 0;

    // Flicker windows
    for (const f of this.flickerWindows) {
      f._t += dt;
      // Random flicker
      if (f._flickerT > 0) {
        f._flickerT -= dt;
        f.mat.emissiveIntensity = f.baseIntensity * 0.1;
      } else {
        if (Math.random() < f.flickerChance) {
          f._flickerT = f.flickerDur;
        }
        // Pulse animation
        let intensity = f.baseIntensity;
        if (f.pulseFreq > 0) {
          intensity *= 1 + Math.sin(f._t * f.pulseFreq) * f.pulseAmp;
        }
        f.mat.emissiveIntensity = intensity * nightFactor;
      }
    }

    // Rotate beacons
    for (const b of this.beacons) {
      const angle = (time + b.phase) * 1.5;
      b.light.intensity = (3 + Math.sin(angle) * 3) * nightFactor;
      const mat = b.sphere.material;
      mat.opacity = 0.5 + Math.sin(angle) * 0.5;
      mat.transparent = true;
    }
  }
}
