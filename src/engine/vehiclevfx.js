// =============================================================================
// VEHICLE VFX ENGINE — Vehicle-specific visual effects
// Engine fire on heavy damage, smoke trails, spark showers on collision,
// brake light flash, wheel spin effects, underbody neon glow toggle.
// =============================================================================

import * as THREE from 'three';

export class VehicleVFXEngine {
  constructor(particles, deformation) {
    this.particles = particles;
    this.deformation = deformation;
    this.tracked = []; // { vehicle, lastDamage, fireActive, smokeT }
  }

  /** Register a vehicle for VFX tracking */
  register(vehicle) {
    this.tracked.push({
      vehicle,
      lastDamage: 0,
      fireActive: false,
      smokeT: 0,
      sparkT: 0,
    });
  }

  /** Trigger collision sparks at a point */
  collisionSparks(point, intensity = 1) {
    if (!this.particles) return;
    this.particles.emit('sparks', {
      x: point.x, y: point.y, z: point.z,
      vx: (Math.random() - 0.5) * 8 * intensity,
      vy: 2 + Math.random() * 4 * intensity,
      vz: (Math.random() - 0.5) * 8 * intensity,
      size: 2 + Math.random() * 3,
      life: 0.3 + Math.random() * 0.3,
      count: Math.floor(5 + intensity * 10),
      spread: 0.3,
    });
  }

  /** Trigger debris on collision */
  collisionDebris(point, intensity = 1) {
    if (!this.particles) return;
    this.particles.emit('debris', {
      x: point.x, y: point.y + 0.2, z: point.z,
      vx: (Math.random() - 0.5) * 5 * intensity,
      vy: 3 + Math.random() * 3 * intensity,
      vz: (Math.random() - 0.5) * 5 * intensity,
      size: 3 + Math.random() * 4,
      life: 1.5 + Math.random() * 0.5,
      count: Math.floor(3 + intensity * 5),
      spread: 0.4,
    });
  }

  /** Handle vehicle collision — sparks + deformation + debris */
  onCollision(vehicle, contactPoint, impactForce) {
    if (impactForce < 3) return;
    this.collisionSparks(contactPoint, Math.min(2, impactForce * 0.1));
    if (impactForce > 8) {
      this.collisionDebris(contactPoint, Math.min(1.5, impactForce * 0.08));
    }
    // Deformation
    if (this.deformation && impactForce > 5) {
      this.deformation.impact(vehicle.group, contactPoint, Math.min(0.4, impactForce * 0.02), 0.8);
    }
  }

  update(dt) {
    for (const t of this.tracked) {
      const v = t.vehicle;
      if (!v || !v.body) continue;

      const damage = this.deformation ? this.deformation.getDamageLevel(v.group) : 0;
      const speed = Math.abs(v.getSpeedKmh());

      // Engine fire on heavy damage
      if (damage > 0.5 && !t.fireActive) {
        t.fireActive = true;
      }
      if (t.fireActive && this.particles) {
        // Emit fire sparks from engine bay (front of car)
        const P = v.preset;
        const wp = v.group.localToWorld(new THREE.Vector3(0, 0.3, -P.length / 2 + 0.3));
        this.particles.emit('sparks', {
          x: wp.x, y: wp.y, z: wp.z,
          vx: (Math.random() - 0.5) * 2,
          vy: 1 + Math.random() * 2,
          vz: (Math.random() - 0.5) * 2,
          size: 4 + Math.random() * 3,
          life: 0.5 + Math.random() * 0.3,
          count: 2, spread: 0.2,
        });
      }

      // Smoke trail on moderate damage
      if (damage > 0.2 && this.particles) {
        t.smokeT += dt;
        if (t.smokeT > 0.1) {
          t.smokeT = 0;
          const P = v.preset;
          const wp = v.group.localToWorld(new THREE.Vector3(0, 0.2, P.length / 2 + 0.1));
          this.particles.emit('exhaust', {
            x: wp.x, y: wp.y, z: wp.z,
            vx: -v.body.velocity.x * 0.1, vy: 1.5 + Math.random(),
            vz: -v.body.velocity.z * 0.1,
            size: 6 + Math.random() * 4,
            life: 1.5 + Math.random() * 0.5,
            count: 2, spread: 0.3,
          });
        }
      }

      // Brake screech sparks when braking hard at speed
      if (speed > 50 && v.body && v.body.velocity) {
        const decel = Math.abs(v.body.velocity.length() - (v._lastSpd || v.body.velocity.length()));
        v._lastSpd = v.body.velocity.length();
        if (decel > 0.5 && this.particles && Math.random() < 0.3) {
          const P = v.preset;
          for (const wx of [P.width / 2, -P.width / 2]) {
            const wp = v.group.localToWorld(new THREE.Vector3(wx, 0.1, P.length / 2 - 0.3));
            this.particles.emit('sparks', {
              x: wp.x, y: wp.y, z: wp.z,
              vx: 0, vy: 0.5, vz: 0,
              size: 1.5, life: 0.2, count: 1, spread: 0.1,
            });
          }
        }
      }
    }
  }
}
