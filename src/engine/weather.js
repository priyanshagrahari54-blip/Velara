// =============================================================================
// WEATHER ENGINE — Dynamic atmospheric simulation
// Rain, fog density, cloud cover, wind direction/strength, wet streets.
// Integrates with particle engine for rain + environment for fog/sky.
// =============================================================================

import * as THREE from 'three';

const WEATHER_STATES = {
  clear:    { fog: 0.008, rain: 0,    wind: 0.5, cloudCover: 0.2, wetness: 0 },
  cloudy:   { fog: 0.012, rain: 0,    wind: 1.5, cloudCover: 0.6, wetness: 0 },
  overcast: { fog: 0.018, rain: 0,    wind: 2.5, cloudCover: 0.9, wetness: 0.1 },
  drizzle:  { fog: 0.022, rain: 0.3,  wind: 2.0, cloudCover: 0.8, wetness: 0.4 },
  rain:     { fog: 0.030, rain: 0.7,  wind: 3.5, cloudCover: 0.95, wetness: 0.7 },
  storm:    { fog: 0.045, rain: 1.0,  wind: 6.0, cloudCover: 1.0, wetness: 1.0 },
  foggy:    { fog: 0.060, rain: 0,    wind: 0.3, cloudCover: 0.5, wetness: 0.2 },
};

export class WeatherEngine {
  constructor(env, particles) {
    this.env = env;
    this.particles = particles;
    this.state = 'clear';
    this.config = { ...WEATHER_STATES.clear };
    this.target = { ...WEATHER_STATES.clear };
    this.wetness = 0;        // 0-1, affects road material roughness
    this.windDir = Math.random() * Math.PI * 2;
    this.windStrength = 0.5;
    this._transitionT = 0;
    this._transitionDur = 5;   // 5 second smooth transitions
    this._autoChangeT = 0;
    this._autoChangeInterval = 60; // auto weather change every 60s
    this._wetMats = [];       // materials affected by wetness
  }

  /** Register a material that responds to wetness (roads, sidewalks) */
  registerWetMaterial(mat) {
    this._wetMats.push({ mat, baseRoughness: mat.roughness || 0.8, baseMetalness: mat.metalness || 0.1 });
  }

  /** Set weather state with smooth transition */
  setWeather(name, instant = false) {
    if (!WEATHER_STATES[name]) return;
    this.state = name;
    this.target = { ...WEATHER_STATES[name] };
    if (instant) {
      this.config = { ...this.target };
      this._applyConfig();
    }
    this._transitionT = 0;
  }

  /** Get current weather label */
  get label() {
    return this.state.charAt(0).toUpperCase() + this.state.slice(1);
  }

  /** Auto-cycle weather states */
  autoCycle() {
    const states = Object.keys(WEATHER_STATES);
    const weights = [3, 2, 1, 1, 1, 0.3, 0.5]; // clear/cloudy common, storm rare
    let total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < states.length; i++) {
      r -= weights[i];
      if (r <= 0) { this.setWeather(states[i]); return; }
    }
  }

  _applyConfig() {
    // Update fog
    if (this.env && this.env.scene && this.env.scene.fog) {
      this.env.scene.fog.density = this.config.fog;
    }
    // Update rain particles
    if (this.particles) {
      if (this.config.rain > 0) {
        this.particles.setRain(true);
        this.particles._rainIntensity = this.config.rain;
      } else {
        this.particles.setRain(false);
      }
    }
    // Update wetness on materials
    this.wetness = this.config.wetness;
    for (const wm of this._wetMats) {
      // Wet surfaces = lower roughness (more reflective), higher metalness
      wm.mat.roughness = wm.baseRoughness * (1 - this.wetness * 0.5);
      wm.mat.metalness = wm.baseMetalness + this.wetness * 0.3;
      wm.mat.needsUpdate = true;
    }
    // Wind
    this.windStrength = this.config.wind;
  }

  update(dt) {
    // Smooth transition
    if (this._transitionT < this._transitionDur) {
      this._transitionT += dt;
      const t = Math.min(1, this._transitionT / this._transitionDur);
      const ease = t * t * (3 - 2 * t); // smoothstep
      for (const key of ['fog', 'rain', 'wind', 'cloudCover', 'wetness']) {
        this.config[key] = this.config[key] + (this.target[key] - this.config[key]) * ease * dt * 2;
      }
      this._applyConfig();
    }

    // Auto weather changes
    this._autoChangeT += dt;
    if (this._autoChangeT > this._autoChangeInterval) {
      this._autoChangeT = 0;
      this._autoChangeInterval = 45 + Math.random() * 60;
      this.autoCycle();
    }

    // Animate wind direction slowly
    this.windDir += dt * 0.05 * this.windStrength;
  }

  /** Get wind force vector for particle systems */
  getWindVector() {
    return {
      x: Math.cos(this.windDir) * this.windStrength,
      z: Math.sin(this.windDir) * this.windStrength,
    };
  }
}
