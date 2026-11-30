// =============================================================================
// MOTION BLUR ENGINE — Speed-based motion blur for sense of velocity
// Uses velocity buffer (camera + object movement) for directional blur.
// Only activates above threshold speed — subtle at low speed, intense at high.
// =============================================================================

import * as THREE from 'three';

const MOTION_BLUR_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uVelocity: { value: new THREE.Vector2(0, 0) },
    uStrength: { value: 0 },
    uSamples: { value: 8 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uVelocity;
    uniform float uStrength;
    uniform float uSamples;
    varying vec2 vUv;

    void main() {
      vec2 velocity = uVelocity * uStrength;
      vec4 color = texture2D(tDiffuse, vUv);
      float totalWeight = 1.0;

      for (float i = 1.0; i < 16.0; i += 1.0) {
        if (i >= uSamples) break;
        float t = i / uSamples;
        vec2 offset = velocity * t;
        vec4 sample = texture2D(tDiffuse, vUv + offset);
        color += sample;
        totalWeight += 1.0;
      }

      gl_FragColor = color / totalWeight;
    }
  `,
};

export class MotionBlurEngine {
  constructor() {
    this.pass = null;
    this.enabled = true;
    this.threshold = 30;      // km/h — blur starts
    this.maxBlur = 120;       // km/h — full blur
    this.lastCamPos = new THREE.Vector3();
    this.velocity = new THREE.Vector2(0, 0);
  }

  /** Create the ShaderPass for post-processing chain */
  createPass() {
    this.pass = new THREE.ShaderPass(MOTION_BLUR_SHADER);
    this.pass.renderToScreen = false;
    return this.pass;
  }

  /** Update blur based on vehicle speed + camera movement */
  update(dt, speedKmh, camera) {
    if (!this.pass || !this.enabled) return;

    // Calculate blur intensity from speed
    const speedFactor = Math.max(0, Math.min(1,
      (Math.abs(speedKmh) - this.threshold) / (this.maxBlur - this.threshold)));

    // Also factor in camera angular velocity for turn blur
    const camPos = new THREE.Vector3();
    camera.getWorldPosition(camPos);
    const camDelta = camPos.clone().sub(this.lastCamPos);
    this.lastCamPos.copy(camPos);

    // Screen-space velocity from camera movement
    const angularVel = Math.abs(camDelta.x) + Math.abs(camDelta.z);
    const angularFactor = Math.min(1, angularVel * 8);

    const strength = Math.max(speedFactor, angularFactor * 0.5);

    // Direction based on camera forward + velocity
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    const right = new THREE.Vector3();
    right.crossVectors(forward, camera.up).normalize();

    // Project movement onto screen space
    const moveX = camDelta.dot(right);
    const moveY = camDelta.dot(forward);
    this.velocity.set(-moveX * 0.3, moveY * 0.15);

    this.pass.uniforms.uVelocity.value.copy(this.velocity);
    this.pass.uniforms.uStrength.value = strength * 0.5;
    this.pass.uniforms.uSamples.value = Math.floor(4 + strength * 8);
    this.pass.enabled = strength > 0.01;
  }
}
