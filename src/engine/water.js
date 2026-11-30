// =============================================================================
// WATER SHADER ENGINE — Animated water surfaces with reflections
// Fountain water, puddles, wet road reflections.
// Custom vertex displacement + fragment shader for realistic water look.
// =============================================================================

import * as THREE from 'three';

const WATER_VERT = `
  uniform float uTime;
  uniform float uWaveHeight;
  uniform float uWaveFreq;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vWave;

  void main() {
    vec3 pos = position;
    // Multi-frequency wave displacement
    float w1 = sin(pos.x * uWaveFreq + uTime * 1.5) * cos(pos.z * uWaveFreq * 0.8 + uTime * 1.2);
    float w2 = sin(pos.x * uWaveFreq * 1.7 + uTime * 2.3) * cos(pos.z * uWaveFreq * 1.3 + uTime * 1.8);
    float w3 = sin((pos.x + pos.z) * uWaveFreq * 0.5 + uTime * 0.8);
    float wave = (w1 * 0.5 + w2 * 0.3 + w3 * 0.2) * uWaveHeight;
    pos.y += wave;
    vWave = wave;

    // Approximate normal from wave derivatives
    float dx = cos(pos.x * uWaveFreq + uTime * 1.5) * uWaveHeight * uWaveFreq;
    float dz = -sin(pos.z * uWaveFreq * 0.8 + uTime * 1.2) * uWaveHeight * uWaveFreq * 0.8;
    vNormal = normalize(vec3(-dx, 1.0, -dz));

    vec4 worldPos = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const WATER_FRAG = `
  uniform vec3 uColorDeep;
  uniform vec3 uColorShallow;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uFresnelPower;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vWave;

  void main() {
    // Depth-based color blend
    float depth = (vWave + 1.0) * 0.5;
    vec3 color = mix(uColorDeep, uColorShallow, depth);

    // Fresnel — more reflective at grazing angles
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - max(dot(vNormal, viewDir), 0.0), uFresnelPower);
    color = mix(color, vec3(0.7, 0.8, 0.95), fresnel * 0.4);

    // Sparkle highlights from wave peaks
    float sparkle = smoothstep(0.7, 1.0, vWave);
    color += vec3(sparkle * 0.15);

    // Caustic-like ripple pattern
    float caustic = sin(vWorldPos.x * 3.0 + uTime * 2.0) * sin(vWorldPos.z * 3.0 + uTime * 1.7);
    color += vec3(max(0.0, caustic) * 0.05);

    gl_FragColor = vec4(color, uOpacity);
  }
`;

export class WaterEngine {
  constructor(scene) {
    this.scene = scene;
    this.bodies = [];
    this.uniforms = null;
    this._sharedMat = null;
  }

  /** Create shared water material */
  _getMaterial() {
    if (this._sharedMat) return this._sharedMat;
    this.uniforms = {
      uTime: { value: 0 },
      uWaveHeight: { value: 0.08 },
      uWaveFreq: { value: 2.0 },
      uColorDeep: { value: new THREE.Color(0x0a2030) },
      uColorShallow: { value: new THREE.Color(0x2a6080) },
      uOpacity: { value: 0.85 },
      uFresnelPower: { value: 2.5 },
    };
    this._sharedMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
      transparent: true,
      side: THREE.DoubleSide,
    });
    return this._sharedMat;
  }

  /** Add a water surface at position */
  addSurface(x, y, z, width, depth, opts = {}) {
    const geo = new THREE.PlaneGeometry(width, depth, Math.max(8, width), Math.max(8, depth));
    geo.rotateX(-Math.PI / 2);
    const mat = opts.custom
      ? new THREE.ShaderMaterial({
          uniforms: {
            ...this.uniforms,
            uColorDeep: { value: new THREE.Color(opts.colorDeep || 0x0a2030) },
            uColorShallow: { value: new THREE.Color(opts.colorShallow || 0x2a6080) },
            uWaveHeight: { value: opts.waveHeight || 0.08 },
            uWaveFreq: { value: opts.waveFreq || 2.0 },
            uOpacity: { value: opts.opacity || 0.85 },
            uFresnelPower: { value: 2.5 },
            uTime: { value: 0 },
          },
          vertexShader: WATER_VERT,
          fragmentShader: WATER_FRAG,
          transparent: true,
          side: THREE.DoubleSide,
        })
      : this._getMaterial();

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    const entry = { mesh, mat, opts };
    this.bodies.push(entry);
    return entry;
  }

  /** Create a puddle on the ground */
  addPuddle(x, z, radius = 1.5) {
    const geo = new THREE.CircleGeometry(radius, 16);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uWaveHeight: { value: 0.02 },
        uWaveFreq: { value: 5.0 },
        uColorDeep: { value: new THREE.Color(0x1a1a25) },
        uColorShallow: { value: new THREE.Color(0x3a4a55) },
        uOpacity: { value: 0.6 },
        uFresnelPower: { value: 3.0 },
      },
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
      transparent: true,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 0.02, z);
    this.scene.add(mesh);
    this.bodies.push({ mesh, mat, opts: { isPuddle: true } });
    return mesh;
  }

  update(dt, time) {
    for (const body of this.bodies) {
      if (body.mat.uniforms && body.mat.uniforms.uTime) {
        body.mat.uniforms.uTime.value = time;
      }
    }
    if (this.uniforms) this.uniforms.uTime.value = time;
  }
}
