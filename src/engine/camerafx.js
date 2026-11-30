// =============================================================================
// CAMERA FX ENGINE — Cinematic camera effects
// Screen shake on impacts, FOV punch on acceleration, impact zoom,
// subtle breathing idle motion, collision recoil.
// =============================================================================

import * as THREE from 'three';

export class CameraFXEngine {
  constructor(camera) {
    this.camera = camera;
    this.baseFOV = camera.fov;
    this.targetFOV = camera.fov;

    // Shake state
    this.shakeIntensity = 0;
    this.shakeDecay = 5.0;
    this.shakeOffset = new THREE.Vector3();

    // FOV punch
    this.fovPunch = 0;
    this.fovVel = 0;

    // Breathing
    this._breathT = 0;

    // Impact zoom
    this._zoomTarget = 0;
    this._zoomCurrent = 0;

    // Recoil
    this._recoilPitch = 0;
    this._recoilYaw = 0;
  }

  /** Trigger screen shake */
  shake(intensity, duration = 0.5) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  /** FOV punch — widen FOV then snap back (speed boost feel) */
  punchFOV(amount) {
    this.fovPunch = Math.max(this.fovPunch, amount);
  }

  /** Impact zoom — quick zoom in then back (for collisions/explosions) */
  impactZoom(amount) {
    this._zoomTarget = Math.max(this._zoomTarget, amount);
  }

  /** Weapon recoil — kick camera up/back */
  recoil(amount = 2) {
    this._recoilPitch += amount;
    this._recoilYaw += (Math.random() - 0.5) * amount * 0.5;
  }

  update(dt, speed = 0) {
    // --- Screen shake ---
    if (this.shakeIntensity > 0.001) {
      this.shakeIntensity *= Math.exp(-this.shakeDecay * dt);
      const s = this.shakeIntensity;
      this.shakeOffset.set(
        (Math.random() - 0.5) * s,
        (Math.random() - 0.5) * s,
        (Math.random() - 0.5) * s * 0.5,
      );
      this.camera.position.add(this.shakeOffset);
    } else {
      this.shakeOffset.set(0, 0, 0);
    }

    // --- FOV dynamics ---
    // Speed-based FOV: faster = wider FOV (sense of speed)
    const speedFOV = Math.min(8, Math.abs(speed) * 0.08);
    // FOV punch decay
    this.fovPunch *= Math.exp(-6 * dt);
    // Impact zoom decay
    this._zoomCurrent += (this._zoomTarget - this._zoomCurrent) * dt * 8;
    this._zoomTarget *= Math.exp(-4 * dt);

    this.targetFOV = this.baseFOV + speedFOV + this.fovPunch - this._zoomCurrent;
    // Smooth FOV transition
    this.camera.fov += (this.targetFOV - this.camera.fov) * dt * 5;
    this.camera.updateProjectionMatrix();

    // --- Breathing (idle subtle motion) ---
    this._breathT += dt;
    const breath = Math.sin(this._breathT * 1.5) * 0.15;
    this.camera.position.y += breath * dt;

    // --- Recoil decay ---
    this._recoilPitch *= Math.exp(-8 * dt);
    this._recoilYaw *= Math.exp(-8 * dt);
    if (Math.abs(this._recoilPitch) > 0.01) {
      this.camera.rotation.x += this._recoilPitch * dt * 0.02;
    }
    if (Math.abs(this._recoilYaw) > 0.01) {
      this.camera.rotation.y += this._recoilYaw * dt * 0.02;
    }
  }

  /** Reset camera to base state */
  reset() {
    this.camera.fov = this.baseFOV;
    this.camera.updateProjectionMatrix();
    this.shakeIntensity = 0;
    this.fovPunch = 0;
    this._zoomTarget = 0;
    this._zoomCurrent = 0;
    this._recoilPitch = 0;
    this._recoilYaw = 0;
  }
}
