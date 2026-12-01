import * as THREE from 'three';
import * as CANNON from 'cannon-es';

import { createRenderer, createPostFX } from '../engine/renderer.js';
import { QualityManager } from '../engine/quality.js';
import { createPhysicsWorld, FIXED_STEP, MAX_SUBSTEPS } from '../engine/physics.js';
import { InputManager } from '../engine/input.js';
import { CameraRig } from '../engine/camera.js';

import { createEnvironment } from '../world/environment.js';
import { buildUPMap, UP_EXTENT } from '../world/upmap.js';
import { buildBastiCity } from '../world/basti.js';
import { createFoliage } from '../world/foliage.js';
import { TrafficSystem } from '../world/traffic.js';
import { PedestrianSystem } from '../world/pedestrians.js';
import { AnimalSystem } from '../world/animals.js';
import { ParticleEngine } from '../engine/particles.js';
import { createStreetLife } from '../world/streetlife.js';
import { DeformationEngine } from '../engine/deformation.js';
import { LODEngine } from '../engine/lod.js';
import { ShadowEngine } from '../engine/shadows.js';
import { FramePacer } from '../engine/framepacer.js';
import { OcclusionEngine } from '../engine/occlusion.js';
import { WeatherEngine } from '../engine/weather.js';
import { WaterEngine } from '../engine/water.js';
import { RagdollEngine } from '../engine/ragdoll.js';
import { MotionBlurEngine } from '../engine/motionblur.js';
import { DecalEngine } from '../engine/decal.js';
import { CameraFXEngine } from '../engine/camerafx.js';
import { createRooftopDetails } from '../engine/rooftop.js';
import { VehicleVFXEngine } from '../engine/vehiclevfx.js';
import { NightLifeEngine } from '../engine/nightlife.js';
import { CrowdDensityEngine } from '../engine/crowd.js';

import { Player } from '../gameplay/player.js';
import { GameVehicle, VEHICLE_PRESETS, getVehiclePhysMat } from '../gameplay/vehicle.js';
import { PoliceSystem } from '../gameplay/police.js';
import { GangSystem } from '../gameplay/gang.js';
import { CallSystem } from '../gameplay/calls.js';
import { ParticleFX } from '../gameplay/vfx.js';
import { spawnStreetProps } from '../gameplay/props.js';
import { WeaponManager, WEAPONS } from '../gameplay/weapons.js';
import { buildRange } from '../gameplay/range.js';
import { MissionManager } from '../gameplay/missions.js';

import { AudioEngine } from '../audio/audio.js';
import { UI } from '../ui/ui.js';

// v0.16: Spawn in Basti city (detailed area)
const PLAYER_SPAWN = { x: 184, y: 0.6, z: 215 };

// the garage: vehicles spread to plaza corners — player ko 10m+ clear space
const VEHICLE_SPAWNS = [
  { p: 'coupe', x: 16, y: 1.15, z: 16, yaw: -0.3 },
  { p: 'muscle', x: -16, y: 1.15, z: 16, yaw: 2.6 },
  { p: 'hatch', x: 16, y: 1.15, z: -16, yaw: -0.4 },
  { p: 'van', x: -16, y: 1.15, z: -16, yaw: 0.3 },
  { p: 'police', x: 22, y: 1.15, z: 0, yaw: -1.2 },
];

export class VelaraGame {
  constructor(container) {
    this.container = container;
    this.state = 'start';          // start | playing | paused
    this.mode = 'foot';            // foot | car
    this.money = 0;
    this.health = 100;
    this.pickupsCollected = 0;
    this.cratesDestroyed = 0;
    this.rangeHits = 0;
    this._flipTimer = 0;
    this._touchJump = false;
    this._touchHorn = false;
    this._touchFire = false;
    this._touchAim = false;
    this._aimOverride = false;    // test/debug aim hook
    this._panicPoints = [];        // gunfire positions traffic flees from

    // hardware profile (?profile=g560 - Lenovo G560 2GB aggressive tier)
    this.profile = new URLSearchParams(location.search).get('profile') || 'normal';
    this.qaMode = new URLSearchParams(location.search).has('qa');

    // ------------------------------------------------------- engine layer
    try {
      this.renderer = createRenderer(container, { antialias: this.profile !== 'g560' });
    } catch (e) {
      document.body.insertAdjacentHTML('beforeend',
        '<div style="position:fixed;inset:0;background:#0a0e16;color:#e8ecf4;font:15px/1.7 monospace;' +
        'display:flex;align-items:center;justify-content:center;text-align:center;padding:28px;z-index:9999">' +
        '<div><h2>WebGL2 nahi mila</h2><p>Is GPU par hardware WebGL2 enable nahi ho paya.<br>' +
        '<b>Fix:</b> game ko <b>--safe</b> flag ke saath chalao (Safe Mode shortcut),<br>' +
        'ya graphics driver update karo. Error: ' + String(e.message || e) + '</p></div></div>');
      throw e;
    }
    this._gpuInfo = 'n/a';
    try {
      const gl = this.renderer.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const r = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      this._gpuInfo = r + (/swiftshader|software|llvmpipe|basic render/i.test(r) ? ' [SOFTWARE]' : ' [HW]');
    } catch (e) { /* F3 info optional */ }
    this.canvas = this.renderer.domElement;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05070f);
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 2200);

    this.quality = new QualityManager();
    this.postfx = createPostFX(this.renderer, this.scene, this.camera);

    // -------------------------------------------------------- physics
    this.world = createPhysicsWorld();

    // -------------------------------------------------------- world
    this.env = createEnvironment(this.scene, this.renderer);
    // GOLDEN HOUR boot (user-picked Style B) + auto day-night cycle:
    // dusk -> night -> overcast(subah) -> day -> dusk ... (2.5min/phase)
    this.env.setTime('dusk');
    this.env.startCycle(150);
    // v0.14: Full Uttar Pradesh map — all cities, highways, rivers, landmarks
    this.city = buildUPMap(this.scene, this.world, { profile: this.profile });
    const _mapExtent = UP_EXTENT;
    // v0.16: Detailed Basti city — real areas, buildings, landmarks
    this.bastiCity = buildBastiCity(this.scene, 180, 215);
    // FULL GREEN CITY (user demand): factory-designed trees/bushes/grass,
    // instanced — low tiers par density aadhi + shadows off
    this.foliage = createFoliage(this.scene, {
      lowTier: this.quality.config.pixelRatio <= 0.55,
    });
    this.player = new Player(this.scene, this.world, this.city.groundMat, PLAYER_SPAWN);
    this.world.addContactMaterial(new CANNON.ContactMaterial(
      this.player.physMat, this.city.groundMat, { friction: 0.0, restitution: 0.0 }));

    // the garage (ADR-006: per-vehicle dynamics, shared contact material)
    this.vehicles = VEHICLE_SPAWNS.map((s) => {
      const v = new GameVehicle(this.scene, this.world, s, VEHICLE_PRESETS[s.p]);
      v.reset(s.x, s.z, s.yaw);
      // REMASTER: crash hook — police crime + camera shake + ka-hein audio feel
      v.onCrash = (sev, other) => this._onVehicleCrash(v, sev, other);
      return v;
    });
    // REMASTER: police (wanted/chase/BUSTED) + knockable street props
    this.police = new PoliceSystem(this.scene, this.world, this);
    this.police.onWanted = (n) => this.ui.setWanted(n);
    this.police.onBusted = () => this._busted();
    this.gang = new GangSystem(this.scene, this.world, this);
    this.gang.onKill = () => {
      this.ui.haptic([30, 40, 30]);
      this.calls.onThugKilled();
    };
    this.vfx = new ParticleFX(this.scene);

    // ---- v0.10.0 MISSION MARKER (story beacon) ----
    this.missionMarker = null;   // { x, z, group }
    this.calls = new CallSystem(this);
    // seasons: foliage tint + toast + phone stats
    this.env.state.onSeasonChange = (name) => {
      this.foliage && this.foliage.setSeasonTint(name);
      const ICONS = { spring: '🌸', summer: '☀️', monsoon: '🌧️', winter: '❄️' };
      this.ui.toast(`${ICONS[name] || ''} ${this.env.seasonLabel()}`, false, 2600);
    };
    this.foliage.setSeasonTint(this.env.state.season);
    this.streetProps = spawnStreetProps(this.scene, this.world);
    this._shotsRead = 0;
    // designed GLB models: qa/tests skip (logic-only), g560 sirf active, normal staggered
    if (!this.qaMode && this.profile !== 'g560') {
      this.vehicles.forEach((v, i) => setTimeout(() => v.ensureGLB(), 400 + i * 600));
    }
    this.activeVehicle = this.vehicles[0];
    // only the ACTIVE vehicle's headlight spots render — 8 live spotlights
    // would explode the shader cost (SwiftShader OOM in smoke test)
    this._applyActiveVehicle();

    this.traffic = new TrafficSystem(this.scene, this.world, this.city.ROADS, UP_EXTENT, this.city, { profile: this.profile });
    // pedestrians: sidewalk NPCs — panic on gunfire, knockdown by cars,
    // recycle around player (GTA-style density). g560 = 10 peds, else 22.
    this.peds = new PedestrianSystem(
      this.scene, this.city.ROADS, UP_EXTENT, this._panicPoints,
      () => (this.activeVehicle
        ? { x: this.activeVehicle.body.position.x, z: this.activeVehicle.body.position.z,
            speedKmh: Math.abs(this.activeVehicle.getSpeedKmh()) }
        : { x: this.player.position.x, z: this.player.position.z, speedKmh: 0 }),
      this.profile === 'g560' ? 12 : 28);
    // animals: birds (flock overhead) + stray dogs (ground wander/chase)
    this.animals = new AnimalSystem(
      this.scene,
      () => (this.activeVehicle
        ? { x: this.activeVehicle.body.position.x, z: this.activeVehicle.body.position.z }
        : { x: this.player.position.x, z: this.player.position.z }),
      this.city.ROADS, UP_EXTENT);

    // === NEW ENGINES: particles, street life, deformation ===
    const lowTier = this.profile === 'g560';
    if (!lowTier) {
      this.particles = new ParticleEngine(this.scene, false);
      this.streetLife = createStreetLife(this.scene);
    }
    this.deformation = new DeformationEngine();

    // === OPTIMIZATION ENGINES for 120fps ===
    this.framePacer = new FramePacer(this.quality.config.targetFPS || 60);
    this.lod = new LODEngine(this.scene, this.camera, this.quality.config);
    this.occlusion = new OcclusionEngine(this.camera);
    // Register objects with LOD/occlusion
    this.lod.registerVehicles(this.vehicles);
    this.lod.registerPedestrians(this.peds);
    if (this.streetLife) this.lod.registerStreetLife(this.streetLife);
    if (this.streetLife) this.occlusion.registerGroup(this.streetLife.group);

    // Shadow engine — find the sun directional light
    const sunLight = this.scene.children.find(c => c.isDirectionalLight);
    if (sunLight) {
      this.shadowEngine = new ShadowEngine(this.scene, sunLight, this.camera, this.quality.config);
    }

    // === GAMEPLAY VFX ENGINES ===
    this.weather = new WeatherEngine(this.env, this.particles);
    if (this.city && this.city.roadMat) this.weather.registerWetMaterial(this.city.roadMat);
    this.water = new WaterEngine(this.scene);
    this.ragdoll = new RagdollEngine(this.world, this.scene);
    this.motionBlur = new MotionBlurEngine();
    this.decals = new DecalEngine(this.scene);
    this.cameraFX = new CameraFXEngine(this.camera);
    this.vehicleVFX = new VehicleVFXEngine(this.particles, this.deformation);
    this.vehicleVFX.register(this.activeVehicle);
    // Night life — register glow materials from city
    const glowMats = (this.city && this.city.winGlowMats) ? this.city.winGlowMats : [];
    this.nightLife = new NightLifeEngine(this.env, glowMats);
    for (const gm of glowMats) this.nightLife.registerFlicker(gm, { flickerChance: 0.002, pulseFreq: 0 });
    // Crowd density
    this.crowd = new CrowdDensityEngine(this.peds, this.player, this.env?.state || { hour: 12 });
    // Rooftop details (skip on low tier)
    if (!lowTier && this.city && this.city.buildings) {
      this.rooftopDetails = createRooftopDetails(this.scene, this.city.buildings);
    }

    // Register active vehicle for deformation
    if (this.activeVehicle) {
      const bodyMeshes = this.activeVehicle.group.children.filter(
        c => c.isMesh && c.geometry && c.geometry.attributes.position
      );
      this.deformation.register(this.activeVehicle.group, bodyMeshes);
    }

    this.world.addContactMaterial(new CANNON.ContactMaterial(
      getVehiclePhysMat(), this.traffic.trafficMat, { friction: 0.2, restitution: 0.05 }));

    // shooting range (stunt plaza east side)
    this.range = buildRange(this.scene, this.world);

    // ---------------------------------------------------- ui / audio / meta
    this.audio = new AudioEngine();
    this.ui = new UI(container, {
      onPlay: () => this.startGame(),
      onResume: () => this.resume(),
      onRestart: () => this.restart(),
      onTouchBtn: (name, down) => this._touchBtn(name, down),
      onToggleMusic: () => this.audio.toggleMusic(),
      onToggleSfx: () => this.audio.toggleSfx(),
      onToggleHaptics: () => this.ui.hapticsOn = !this.ui.hapticsOn,
      onPhone: (open) => { this._phoneOpen = open; },
      onCallHangup: () => this.calls.hangUp(),
    });
    this.missions = new MissionManager(this.ui);
    this.input = new InputManager({
      canvas: this.canvas,
      isTouch: this.ui.isTouch,
      isPlaying: () => this.state === 'playing',
      onAction: (a) => this._action(a),
      onLook: (dx, dy) => this.cameraRig.applyLook(dx, dy),
      onZoom: (dir) => this.cameraRig.zoom(dir),
    });
    this.input.bindStick(() => this.ui.stick || { x: 0, y: 0 });
    this.input.bindPad(() => this.ui.pad || { sl: 0, sr: 0, gas: 0, brk: 0, hb: 0 });
    this.cameraRig = new CameraRig(this.camera, {
      player: this.player,
      car: this.activeVehicle,
      getCollidibles: () => this.city.collidableMeshes,
      getMode: () => this.mode,
    });

    // weapons (created after camera rig + ui exist)
    this.weapons = new WeaponManager(this.scene, this.world, {
      camera: this.camera,
      player: this.player,
      cameraRig: this.cameraRig,
      audio: this.audio,
      ui: this.ui,
      onHit: (body, point, dir, dmg, w) => this._onBulletHit(body, point, dir, dmg, w),
    });

    this._setupQuality();
    // Hardware profiles (?qa=1 tests / ?profile=g560 max-speed tier).
    // QA mode (?qa=1): boot straight into the low tier — keeps software
    // renderers (SwiftShader / old iGPUs) alive during headless test runs.
    // g560: dedicated MAX-SPEED tier (0.55 pixel ratio, 8-light cap, skyline
    // off, no AA) — also reached automatically if FPS stays <30 even on low.
    if (new URLSearchParams(location.search).has('qa')) this.quality.set('low');
    else if (this.profile === 'g560') this.quality.set('g560');
    this._setupCollisions();

    this.ui.setMoney(0);
    this.ui.setHealth(100);
    this.ui.setHint(this.ui.isTouch
      ? '<b>Stick</b> se chalo · <b>ENTER</b> button se gaadi · <b>FIRE</b> se shooting'
      : '<b>WASD</b> move · <b>RMB</b> aim · <b>LMB</b> fire · <b>1/2/3</b> weapons · <b>E</b> vehicle · <b>K</b> quality');

    this.clock = new THREE.Clock();
    this._loop = this._loop.bind(this);
    this._loop();
  }

  // ------------------------------------------------------------ aliases
  // (kept stable for tests + debug console)
  get keys() { return this.input.keys; }
  get missionIndex() { return this.missions.index; }
  get car() { return this.activeVehicle; }
  set introT(v) { this.cameraRig.introT = v; }
  get introT() { return this.cameraRig.introT; }

  // ============================================================ quality
  _setupQuality() {
    this.quality.onChange = (cfg) => {
      if (this.env && this.env.setPerf) this.env.setPerf(cfg.far || 2200);
      this.renderer.setPixelRatio(cfg.pixelRatio);
      const sun = this.env.sun;
      sun.castShadow = cfg.shadows;
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      sun.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
      if (this.postfx) {
        this.postfx.bloom.enabled = cfg.bloom > 0;
        this.postfx.bloom.strength = cfg.bloom;
      }
      // g560/60fps: chhota far-plane (fog 150 ke baad kuch nahi dikhta),
      // kam anisotropy, chhota chunk pad, traffic cap, ped stagger
      this.camera.far = cfg.far || 2200;
      this.camera.updateProjectionMatrix();
      if (this.city && this.city.setPerf) {
        this.city.setPerf({ maxLights: cfg.maxLights, skyline: cfg.skyline, viewDist: cfg.viewDist,
          aniso: cfg.aniso, viewPad: cfg.viewPad, detailLod: cfg.detailLod });
      }
      if (this.traffic && this.traffic.setPerf) this.traffic.setPerf({ maxCars: cfg.trafficCap });
      if (this.peds) this.peds.stagger = this.quality.tier === 'g560';
      this._resize();
    };
    this.quality.bootstrap(this.ui.isTouch);
    this.ui.toast(`Graphics: ${this.quality.config.label}`, false, 2200);
  }

  _resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.postfx) {
      const db = this.renderer.getDrawingBufferSize(new THREE.Vector2());
      this.postfx.composer.setSize(db.x, db.y);
    }
  }

  onResize() { this._resize(); }

  // REMASTER: vehicle crash → camera shake + police crimes
  _onVehicleCrash(v, sev, other) {
    if (sev < 4) return;
    this.cameraRig.addShake(Math.min(0.65, sev * 0.03));
    if (v !== this.activeVehicle) return;   // sirf player wali gaadi ke crimes
    const kmh = v.getSpeedKmh();
    if (other && other.gameTag === 'police') this.police.reportCrime(2);
    else if (other && other.gameTag === 'traffic' && kmh > 18) this.police.reportCrime(1);
  }

  // REMASTER: police ne pakad liya — BUSTED overlay + fine + respawn
  _busted() {
    if (this._bustedLock) return;
    this._bustedLock = true;
    this.ui.showBusted(true);
    this.audio.setEngine(0, 0, false);
    this.audio.setSkid(0);
    this.audio.horn(false);
    this.weapons.setTrigger(false);
    this.money = Math.max(0, (this.money || 0) - 300);
    this.ui.setMoney(this.money);
    setTimeout(() => {
      this.ui.showBusted(false);
      this.police.clear();
      if (this.mode === 'car') this.toggleCar();   // gaadi chhod do
      this.player.body.position.set(PLAYER_SPAWN.x, PLAYER_SPAWN.y, PLAYER_SPAWN.z);
      this.player.body.velocity.setZero();
      this.player.body.angularVelocity.setZero();
      this._bustedLock = false;
    }, 2600);
  }

  // HUD clock (1s cadence) — day-night cycle ka time dikhata hai
  _hudClock(dt) {
    this._clockT = (this._clockT || 0) + dt;
    if (this._clockT < 1) return;
    this._clockT = 0;
    const phase = { day: 'DIN', dusk: 'SHAAM', night: 'RAAT', overcast: 'SUBAH' }[this.env.timeName] || '';
    this.ui.setClock(this.env.clockString(), phase + (this.env.raining ? ' · 🌧️' : ''));
  }

  // ============================================================ actions
  _action(name) {
    switch (name) {
      case 'enterCar': this.toggleCar(); break;
      case 'timeCycle': {
        const t = this.env.cycleTime();
        this.ui.toast(t === 'night' ? '🌙 Raat' : t === 'dusk' ? '🌇 Shaam' : '☀️ Din');
        break;
      }
      case 'reloadOrRain': {
        if (this.mode === 'foot') this.weapons.startReload();
        else {
          const on = this.env.toggleRain();
          this.ui.toast(on ? '🌧️ Rain incoming — roads are slick' : '🌈 Rain stopped');
        }
        break;
      }
      case 'camDist': this.cameraRig.cycleDist(); break;
      case 'musicToggle': {
        const on = this.audio.toggleMusic();
        this.ui.toast(on ? '🔊 Music on' : '🔇 Music off');
        break;
      }
      case 'recoverCar': this.recoverCar(); break;
      case 'debugToggle':
        this.ui.toggleDebug();
        break;
      case 'qualityCycle': {
        const cfg = this.quality.cycle();
        this.ui.toast(`Graphics: ${cfg.label}`);
        break;
      }
      case 'weapon1': if (this.mode === 'foot') this.weapons.select(0); break;
      case 'weapon2': if (this.mode === 'foot') this.weapons.select(1); break;
      case 'weapon3': if (this.mode === 'foot') this.weapons.select(2); break;
      case 'weaponCycle': if (this.mode === 'foot') this.weapons.cycle(); break;
      case 'pause': this.pause(); break;
    }
  }

  _touchBtn(name, down) {
    if (this.state !== 'playing') return;
    if (name === 'a') this._touchJump = down;
    if (name === 'h') this._touchHorn = down;
    if (name === 'f') this._touchFire = down;
    if (name === 'aim') this._touchAim = down;
    if (name === 'w' && down && this.mode === 'foot') this.weapons.cycle();
    if (name === 'e' && down) this.toggleCar();
  }

  /** Test/debug hook: force aim mode on/off (bypasses mouse/touch). */
  setAimOverride(v) { this._aimOverride = !!v; }

  _applyActiveVehicle() {
    // g560: active gaadi ka hi GLB load hota hai (draw budget ka bachav)
    if (this.profile === 'g560' && this.activeVehicle) this.activeVehicle.ensureGLB();
    for (const v of this.vehicles) {
      const on = v === this.activeVehicle;
      for (const s of v.spots) s.visible = on;
      // headGlow sprites also follow active vehicle visibility
      if (v.headGlow) for (const sp of v.headGlow) sp.visible = on;
    }
    if (this.cameraRig) this.cameraRig.car = this.activeVehicle;
  }

  // ========================================================== collisions
  _setupCollisions() {
    let lastCarThud = 0, lastPlayerThud = 0;
    for (const veh of this.vehicles) {
      veh.body.addEventListener('collide', (e) => {
        const impact = Math.abs(e.contact.getImpactVelocityAlongNormal());
        const now = performance.now();
        const crate = this.city.crates.find((c) => c.body === e.body);
        if (crate && impact > 4.2 && !crate.destroyed) {
          crate.destroyed = true;
          crate.mesh.material.color.setHex(0x241a12);
          this.cratesDestroyed++;
          this.audio.thud(impact);
          return;
        }
        if (impact > 3 && now - lastCarThud > 130) {
          lastCarThud = now;
          this.audio.thud(impact);
          if (impact > 7 && veh === this.activeVehicle && this.mode === 'car') {
            this.health -= (impact - 7) * 2.0;
            this.ui.flashDamage();
            this.cameraRig.addShake(impact / 16);
            if (this.health <= 0) this._wasted();
          }
        }
      });
    }
    this.player.body.addEventListener('collide', (e) => {
      const impact = Math.abs(e.contact.getImpactVelocityAlongNormal());
      const now = performance.now();
      if (impact > 5 && now - lastPlayerThud > 200) {
        lastPlayerThud = now;
        this.audio.thud(impact * 0.6);
        this.ui.flashDamage();
      }
    });
  }

  // ======================================================= bullet hits
  _onBulletHit(body, point, dir, dmg, weapon) {
    // v0.8.0 — gang thugs pe lagti hai to damage + hitmarker
    if (this.gang && this.gang.takeDamage(body, dmg)) {
      this.ui.hitmarker();
      this.vfx.burst(point.x, point.y, point.z, 0x6e1414, 8, 1.8, 0.4);
      if (this.ui.haptic) this.ui.haptic(18);
      return;
    }
    // shooting range plates
    const t = this.range.targetByBody.get(body);
    if (t) {
      if (this.range.hit(t)) {
        this.rangeHits++;
        this.addMoney(100);
        this.ui.hitmarker();
        this.audio.hitmark();
      }
      return;
    }
    // crates shoot bhi toot jaate hain
    const crate = this.city.crates.find((c) => c.body === body);
    if (crate && !crate.destroyed) {
      crate.destroyed = true;
      crate.mesh.material.color.setHex(0x241a12);
      this.cratesDestroyed++;
      this.ui.hitmarker();
      this.audio.thud(6);
      return;
    }
    // traffic — bullet se ghabra ke bhaagti hai
    const tcar = this.traffic.cars.find((c) => c.body === body);
    if (tcar) {
      this.ui.hitmarker();
      this._panicPoints.push({ x: point.x, z: point.z, t: 4 });
      return;
    }
    // our garage vehicles
    if (this.vehicles.some((v) => v.body === body)) {
      this.ui.hitmarker();
      return;
    }
    // any other dynamic prop (cones etc.)
    if (body && body.type === CANNON.Body.DYNAMIC) this.ui.hitmarker();
  }

  // ============================================================= economy
  addMoney(v) {
    this.money += v;
    this.ui.setMoney(this.money);
  }

  // =========================================================== car / mode
  nearestVehicle(maxDist = 4.8) {
    const p = this.player.position;
    let best = null, bestD = maxDist;
    for (const v of this.vehicles) {
      const c = v.body.position;
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      if (d < bestD) { best = v; bestD = d; }
    }
    return best;
  }

  toggleCar() {
    if (this.mode === 'foot') {
      const v = this.nearestVehicle();
      if (!v) {
        this.ui.toast('No vehicle nearby — follow the map dots');
        return;
      }
      this.activeVehicle = v;
      this._applyActiveVehicle();
      this.mode = 'car';
      this.player.removeFromWorld();
      this.player.group.visible = false;
      this.weapons.setEnabled(false);
      this.weapons.setTrigger(false);
      this.cameraRig.setAiming(false);
      this.player.aiming = false;
      this.ui.showSpeedo(true);
      this.ui.showWeapon(false);
      this.ui.setCrosshair(0, false);
      if (this.ui.setTouchMode) this.ui.setTouchMode('car');
      this.ui.toast(`🔑 ${v.preset.name} — ${v.preset.desc}`, false, 2200);
      this.cameraRig.dist = 8.2;
    } else {
      const r = new THREE.Vector3(1, 0, 0).applyQuaternion(this.car.group.quaternion);
      const c = this.car.body.position;
      this.mode = 'foot';
      this.player.respawn(c.x + r.x * 2.4, 0.6, c.z + r.z * 2.4);
      this.player.addToWorld();
      this.player.group.visible = true;
      this.weapons.setEnabled(true);
      this.weapons._syncUI();
      this.ui.showSpeedo(false);
      this.ui.showWeapon(true);
      if (this.ui.setTouchMode) this.ui.setTouchMode('foot');
      this.cameraRig.dist = 6.5;
    }
  }

  recoverCar() {
    if (this.mode !== 'car') return;
    const c = this.car.body.position;
    const f = this.car.getForwardVector(new THREE.Vector3());
    this.car.reset(c.x, c.z, Math.atan2(-f.x, -f.z) + Math.PI);
    this.car.body.position.y = c.y + 1.0;
    this.ui.toast('🔧 Vehicle recovered');
  }

  setMissionMarker(x, z) {
    this.clearMissionMarker();
    const group = new THREE.Group();
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6, 1.6, 34, 18, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffce54, transparent: true, opacity: 0.16,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide,
      }));
    pillar.position.y = 17;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.4, 5.4, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffce54, transparent: true, opacity: 0.5,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide,
      }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    group.add(pillar, ring);
    group.position.set(x, 0, z);
    this.scene.add(group);
    this.missionMarker = { x, z, group };
  }

  clearMissionMarker() {
    if (this.missionMarker) {
      this.scene.remove(this.missionMarker.group);
      this.missionMarker.group.traverse((o) => {
        if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); }
      });
      this.missionMarker = null;
    }
  }

  _wasted() {
    this.health = 100;
    this.money = Math.max(0, this.money - 500);
    this.ui.setMoney(this.money);
    this.ui.toast('💀 WASTED — hospital bill ₹500', false, 3200);
    if (this.mode === 'car') this.toggleCar();
    this.player.respawn(PLAYER_SPAWN.x, PLAYER_SPAWN.y, PLAYER_SPAWN.z);
    for (const v of this.vehicles) v.resetToSpawn();
    this.activeVehicle = this.vehicles[0];
    this._applyActiveVehicle();
    this.ui.setHealth(100);
  }

  // ================================================================ flow
  startGame() {
    this.audio.init();
    this.audio.loadSamples && this.audio.loadSamples();
    this.ui.renderContacts(this.calls.contactsList(), (id) => {
      const MAP = { vikram: 'missionDone', raja: 'thugKilled', mom: 'mom', unknown: 'wrong' };
      if (this.calls.state === 'idle') this.calls.call(MAP[id] || 'wrong');
      this.ui.togglePhone(false);
    });
    if (this.audio.ctx && this.audio.ctx.state === 'suspended') this.audio.ctx.resume();
    this.ui.hideStart();
    this.ui.showHUD();
    this.ui.showWeapon(true);
    this.state = 'playing';
    this.cameraRig.startIntro();
    this.clock.getDelta();
    this.input.tryLock();
    setTimeout(() => this.ui.fadeHint(), 4000);
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.ui.showPause(true);
    if (document.pointerLockElement) document.exitPointerLock();
    this.audio.setEngine(0, 0, false);
    this.audio.setSkid(0);
    this.audio.horn(false);
    this.weapons.setTrigger(false);
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.ui.showPause(false);
    this.clock.getDelta();
    if (this.audio.ctx && this.audio.ctx.state === 'suspended') this.audio.ctx.resume();
  }

  restart() {
    this.ui.showPause(false);
    this.state = 'playing';
    this.money = 0; this.health = 100;
    this.pickupsCollected = 0; this.cratesDestroyed = 0; this.rangeHits = 0;
    this.city.resetProps();
    this.peds.reset();
    this.range.reset();
    this.weapons.state.forEach((s, i) => { s.mag = WEAPONS[i].magSize; s.reserve = WEAPONS[i].reserveMax; });
    this.weapons.index = -1;            // force re-select to slot 1
    this.weapons.select(0);
    if (this.mode === 'car') {
      this.player.addToWorld();
      this.player.group.visible = true;
      this.mode = 'foot';
      this.ui.showSpeedo(false);
    }
    this.weapons.setEnabled(true);
    this.ui.showWeapon(true);
    this.player.respawn(PLAYER_SPAWN.x, PLAYER_SPAWN.y, PLAYER_SPAWN.z);
    for (const v of this.vehicles) v.resetToSpawn();
    this.activeVehicle = this.vehicles[0];
    this._applyActiveVehicle();
    this.ui.setMoney(0); this.ui.setHealth(100);
    this.missions.reset();
    this.clock.getDelta();
  }

  // ================================================================ loop
  _loop() {
    requestAnimationFrame(this._loop);
    const rawDt = Math.min(this.clock.getDelta(), 0.05);
    // Frame pacer: smooth dt + fixed-step accumulator for physics stability at 120fps
    const dt = this.framePacer
      ? this.framePacer._smoothDt
      : rawDt;
    if (this.state === 'playing') {
      this._update(dt);
      this.quality.frame(dt);
      // ---- v0.12: 120fps dynamic resolution — target is tier's targetFPS.
      // Falls back gracefully if GPU can't sustain 120.
      if (this.state !== 'start') {
        this._dynT = (this._dynT || 0) + dt;
        if (this._dynT > 1.5) {
          this._dynT = 0;
          const f = this.quality.fps;
          const pr = this.quality.config.pixelRatio || 1;
          const targetFPS = this.quality.config.targetFPS || 60;
          const cur = this._dynScale || pr;
          const floor = Math.min(pr, Math.max(0.30, pr * 0.45));
          const lowThresh = targetFPS * 0.85;
          const highThresh = targetFPS * 0.95;
          const nxt = Math.min(pr,
            Math.max(floor, cur + (f < lowThresh ? -0.04 : f > highThresh ? 0.04 : 0)));
          if (Math.abs(nxt - cur) > 0.001) {
            this._dynScale = nxt;
            this.renderer.setPixelRatio(nxt);
            this.renderer.setSize(window.innerWidth, window.innerHeight);
            if (this.postfx) {
              const db = this.renderer.getDrawingBufferSize(new THREE.Vector2());
              this.postfx.composer.setSize(db.x, db.y);
            }
          }
        }
      }
    }
    if (this._noRender) return; // test hook: logic-only stepping (no GPU work)
    // start screen: the 3D backdrop renders at ~20fps (saves battery /
    // keeps weak GPUs alive); gameplay always renders full rate.
    if (this.state === 'start' && ((this._bgFrame = (this._bgFrame || 0) + 1) % 3) !== 1) return;
    if (this.postfx) {
      if (this.postfx.grade) {
        this._gradeT = (this._gradeT || 0) + dt;
        this.postfx.grade.uniforms.uTime.value = this._gradeT;
      }
      this.postfx.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    // ---- F3 debug overlay (0.25s cadence, render ke baad — info frame ka) ----
    this._dbgT = (this._dbgT || 0) + dt;
    if (this._dbgT > 0.25 && this.ui.debugEl && this.ui.debugEl.style.display === 'block') {
      this._dbgT = 0;
      const inf = this.renderer.info;
      const mem = performance.memory ? `${(performance.memory.usedJSHeapSize / 1048576).toFixed(0)}MB` : 'n/a';
      const cs = this.city.chunkStats();
      const ps = this.peds.stats();
      const fpInfo = this.framePacer ? ` | jitter ${(this.framePacer.jitter * 100).toFixed(0)}%` : '';
      this.ui.updateDebug([
        `FPS ${this.quality.fps.toFixed(0)}${fpInfo} | ${this.quality.config.label} | view ${this.quality.config.viewDist || 260}m`,
        `GPU ${this._gpuInfo} | scale ${(this._dynScale || this.quality.config.pixelRatio || 1).toFixed(2)}`,
        `draws ${inf.render.calls} | tris ${(inf.render.triangles / 1000).toFixed(0)}k`,
        `geoms ${inf.memory.geometries} | tex ${inf.memory.textures} | heap ${mem}`,
        `chunks ${cs.visible}/${cs.total} | peds ${ps.count} (${ps.walking}w/${ps.panicking}p/${ps.down}d)`,
        `traffic ${this.traffic.cars.length} | metro ${this.city.metroPos().toFixed(0)}m`,
      ]);
    }
  }

  _update(dt) {
    this._totalTime = (this._totalTime || 0) + dt;
    // ------------------------------------------------------ player / car
    if (this.mode === 'foot') {
      const input = this.input.footInput();
      input.jump = input.jump || this._touchJump;

      // weapon aiming state feeds player pose + camera
      const aiming = !!(this.input.mouse.aim || this._touchAim || this._aimOverride);
      this.weapons.setAim(aiming);
      this.cameraRig.setAiming(aiming);
      this.player.aiming = aiming;
      this.player.aimPitch = this.cameraRig.pitch;

      this.player.update(dt, input, this.cameraRig.yaw);

      // trigger: mouse fire (only while locked/aiming — input gates) or touch
      this.weapons.setTrigger(!!(this.input.mouse.fire || this._touchFire));
      this.weapons.setEnabled(true);
      this.weapons.update(dt);

      // parked cars still simulate (handbrake on)
      for (const v of this.vehicles) {
        v.update(dt, { throttle: 0, steer: 0, handbrake: true, parked: true }, this.env);
      }
      this.ui.setSpeed(0, '—');
      this.ui.setCarDamage(null);
      this.audio.setSkid(0);
      this._hudClock(dt);

      const near = this.nearestVehicle();
      let promptTxt = null;
      if (near) promptTxt = `Press <b>E</b> — enter the ${near.preset.name} <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" style="vertical-align:-2px"><path d="M4 12l1.6-4.2A2 2 0 0 1 7.5 6.5h7A2 2 0 0 1 16.4 8L18 12"/><rect x="3" y="12" width="18" height="4" rx="1"/><circle cx="7.5" cy="17.5" r="1.7"/><circle cx="16.5" cy="17.5" r="1.7"/></svg>`;
      else {
        for (const c of this.range.ammoCrates) {
          if (c.cooldown <= 0 &&
            Math.hypot(this.player.position.x - c.x, this.player.position.z - c.z) < 2.2) {
            promptTxt = '<b>🧰 Ammo crate</b> — walk over for a free refill';
            break;
          }
        }
      }
      this.ui.prompt(promptTxt);
    } else {
      const input = this.input.driveInput(this._touchJump);
      const res = this.activeVehicle.update(dt, input, this.env);
      for (const v of this.vehicles) {
        if (v !== this.activeVehicle) {
          v.update(dt, { throttle: 0, steer: 0, handbrake: true, parked: true }, this.env);
        }
      }
      this.ui.setSpeed(res.kmh, this.activeVehicle.getGear());
      this.ui.setCarDamage(res.damage);
      this.audio.setSkid(res.slipLevel > 0.18 ? Math.min(1, res.slipLevel * 1.6) : 0);
      this._hudClock(dt);
      this.ui.prompt(null);
      const anyWheel = this.activeVehicle.vehicle.wheelInfos.some((w) => w.isInContact);
      if (res.kmh < 3 && (!anyWheel || this.activeVehicle.isFlipped())) {
        this._flipTimer += dt;
        if (this._flipTimer > 2) { this.recoverCar(); this._flipTimer = 0; }
      } else this._flipTimer = 0;
    }

    // ------------------------------------------------------------- physics
    this.world.step(FIXED_STEP, dt, MAX_SUBSTEPS);

    // safety: clamp freak physics blow-ups on EVERY vehicle (ADR-005)
    for (const v of this.vehicles) {
      const vel = v.body.velocity;
      const sp = Math.hypot(vel.x, vel.y, vel.z);
      if (sp > 55) { const s = 55 / sp; vel.x *= s; vel.y *= s; vel.z *= s; }
      const cp = v.body.position;
      if (Math.abs(cp.x) > 520 || Math.abs(cp.z) > 520 || cp.y < -15 || cp.y > 400) {
        v.resetToSpawn();
        if (v === this.activeVehicle && this.mode === 'car') {
          this.ui.toast('🗺️ City limits — turned you around');
        }
      }
    }
    // world bounds: never let the player fall off the map
    if (this.mode === 'foot') {
      const pp = this.player.body.position;
      if (Math.abs(pp.x) > 520 || Math.abs(pp.z) > 520 || pp.y < -10) {
        this.player.respawn(PLAYER_SPAWN.x, PLAYER_SPAWN.y, PLAYER_SPAWN.z);
        this.ui.toast('🗺️ City limits — turned you around');
      }
    }

    if (this.mode === 'foot') {
      const p = this.player.body.position;
      this.player.group.position.set(p.x, p.y - 0.42, p.z);
      this.player.group.quaternion.set(0, 0, 0, 1);

      // walk-over ammo refill
      for (const c of this.range.ammoCrates) {
        if (c.cooldown > 0) continue;
        if (Math.hypot(p.x - c.x, p.z - c.z) < 1.7) {
          c.cooldown = 25;
          this.weapons.refillReserve();
          this.ui.toast('🧰 Ammo restocked — reserves full!', true, 2000);
          this.audio.blip();
        }
      }
    }

    // ------------------------------------------------------------- traffic
    const avoid = [{ x: this.activeVehicle.body.position.x, z: this.activeVehicle.body.position.z }];
    if (this.mode === 'foot') avoid.push({ x: this.player.position.x, z: this.player.position.z });
    for (let i = this._panicPoints.length - 1; i >= 0; i--) {
      const pp = this._panicPoints[i];
      pp.t -= dt;
      if (pp.t <= 0) this._panicPoints.splice(i, 1);
      else avoid.push({ x: pp.x, z: pp.z });
    }
    this.traffic.update(dt, avoid, {
      timeName: this.env.state.timeName,
    });
    if (!this.traffic.onHonk) {
      this.traffic.onHonk = (x, z) => {
        // doori ke hisaab se volume (player ke paas = zyada)
        const d = Math.hypot(x - this.player.position.x, z - this.player.position.z);
        const vol = Math.max(0.05, 0.5 - d * 0.006);
        this.audio.sfx('horn', vol, 0.85 + Math.random() * 0.3);
      };
    }

    // ---------------------------------------------------- pedestrians
    this.peds.update(dt);
    this.animals.update(dt);

    // ----------------------------------------------- new engines
    if (this.particles) {
      this.particles.update(dt);
      // rain emission
      if (this.env && this.env.state && this.env.state.weather === 'rain') {
        const pp = this.activeVehicle ? this.activeVehicle.body.position : this.player.position;
        this.particles.emitRain({ x: pp.x, y: pp.y, z: pp.z });
      }
      // vehicle exhaust smoke
      if (this.activeVehicle && Math.random() < 0.4) {
        const v = this.activeVehicle;
        const P = v.preset;
        const wp = v.group.localToWorld(new THREE.Vector3(0, 0.1, P.length / 2 + 0.1));
        const spd = Math.abs(v.getSpeedKmh());
        this.particles.emit('exhaust', {
          x: wp.x, y: wp.y, z: wp.z,
          vx: -v.body.velocity.x * 0.3, vy: 0.5 + Math.random(), vz: -v.body.velocity.z * 0.3,
          size: 3 + Math.random() * 2, life: 0.8 + Math.random() * 0.4,
          count: 1, spread: 0.15,
        });
        // tire smoke when braking hard at speed
        if (spd > 40) {
          const drift = Math.abs(v.body.angularVelocity.y);
          if (drift > 0.3) {
            for (const wx of [P.width / 2, -P.width / 2]) {
              const twp = v.group.localToWorld(new THREE.Vector3(wx, 0.1, -P.length / 2 + 0.5));
              this.particles.emit('tireSmoke', {
                x: twp.x, y: twp.y, z: twp.z,
                vx: -v.body.velocity.x * 0.2, vy: 1 + Math.random(), vz: -v.body.velocity.z * 0.2,
                size: 5 + Math.random() * 3, life: 1.5 + Math.random() * 0.5,
                count: 2, spread: 0.3,
              });
            }
          }
        }
      }
    }
    if (this.streetLife) this.streetLife.update(dt, this._totalTime || 0);

    // ----------------------------------------------- optimization engines
    if (this.lod) this.lod.update(dt);
    if (this.occlusion) this.occlusion.update();
    if (this.shadowEngine) {
      const pp = this.activeVehicle
        ? this.activeVehicle.body.position
        : this.player.position;
      this.shadowEngine.update(dt, pp);
    }

    // -------------------------------------------------------- environment
    this.env.update(dt, this.camera);

    // ----------------------------------------------- gameplay VFX engines
    if (this.weather) this.weather.update(dt);
    if (this.water) this.water.update(dt, this._totalTime || 0);
    if (this.ragdoll) this.ragdoll.update(dt);
    if (this.decals) this.decals.update(dt);
    if (this.vehicleVFX) this.vehicleVFX.update(dt);
    if (this.crowd) this.crowd.update(dt);
    if (this.nightLife) {
      const isNight = this.env && (this.env.state.timeOfDay === 'night' || this.env.state.timeOfDay === 'dusk');
      this.nightLife.update(dt, this._totalTime || 0, isNight);
    }
    if (this.cameraFX) {
      const spd = this.activeVehicle ? this.activeVehicle.getSpeedKmh() : 0;
      this.cameraFX.update(dt, spd);
    }

    // REMASTER: police pursuit + knockable props + shot-crime detection
    this.police.update(dt, this.player, this.activeVehicle, this.env, this.mode);
    this.streetProps.update();
    {
      const fired = this.weapons.shotsFired || 0;
      if (fired > this._shotsRead) {
        this._shotsRead = fired;
        const p = this.player.position;
        const inRange = Math.hypot(p.x - 104, p.z) < 42;   // shooting range zone
        if (!inRange) this.police.reportCrime(1);
      }
    }
    const worldFocus = this.activeVehicle
      ? this.activeVehicle.body.position
      : this.player.position;
    this.city.update(dt, this.env, worldFocus);
    this.range.update(dt);

    // (clock ab _hudClock se — env day-night cycle driven, top-center chip)

    // ------------------------------------------------------------ pickups
    const px = this.mode === 'foot' ? this.player.position.x : this.activeVehicle.body.position.x;
    const pz = this.mode === 'foot' ? this.player.position.z : this.activeVehicle.body.position.z;
    for (const p of this.city.pickups) {
      if (p.taken) continue;
      if (Math.hypot(p.x - px, p.z - pz) < 1.7) {
        p.taken = true;
        p.mesh.visible = false;
        this.pickupsCollected++;
        this.addMoney(500);
        this.ui.toast('+₹500', true, 1400);
        this.audio.sfx('pickup', 0.85);
        this.ui.haptic(22);
      }
    }

    // ------------------------------------------------------------ missions
    this.missions.update(this);

    // ---------------------------------------------------------- health fx
    this.health = Math.min(100, this.health + dt * 2.2);
    this.ui.setHealth(this.health);

    // --------------------------------------------------------------- horn
    this.audio.horn(!!(this.input.isDown('KeyH') || this._touchHorn) && this.mode === 'car',
      this.activeVehicle.preset.horn);

    // ---------------------------------------------------------- audio mix
    const thr = this.mode === 'car' ? Math.abs(this.input.driveInput(this._touchJump).throttle) : 0;
    this.audio.setEngine(this.mode === 'car' ? this.activeVehicle.getRpm(thr) : 0, thr, this.mode === 'car');
    this.audio.setSkid(this.mode === 'car' ? this.activeVehicle.driftAmount : 0);
    this.audio.setRainLevel(this.env.rainAmount);
    this.audio.update();

    // --------------------------------------------- v0.8.0 systems
    this.gang.update(dt);
    this.calls.update(dt);
    this.vfx.update(dt, this.camera);
    // police siren jab wanted hai (sample layer)
    this.audio.setSiren && this.audio.setSiren(this.police.wanted > 0 && this.police.units.length > 0, 0.45);
    // footsteps — foot mode mein chal rahe ho to
    if (this.mode === 'foot' && this.player.speed2d > 2.2) {
      this._stepT = (this._stepT || 0) + dt * Math.min(this.player.speed2d, 6.5);
      if (this._stepT > 2.3) {
        this._stepT = 0;
        this.audio.footstep && this.audio.footstep();
        this.vfx.burst(this.player.position.x, 0.08, this.player.position.z, 0x8a7a64, 3, 0.9, 0.4, 1.4);
      }
    }

    // --------------------------------------------- v0.9.0 camera auto-follow
    this.cameraRig.followYaw = this.player.facing;
    this.cameraRig.followSpeed = this.mode === 'foot' ? this.player.speed2d : 0;
    // ------------------------------------------------------------- camera
    this.cameraRig.update(dt);

    // ------------------------------------------------------------ minimap
    // g560: 8Hz redraw kaafi hai — 60fps ke liye canvas-2D cost kaato
    if (this.quality.config.minimap === false) return;   // emergency tier: poora band
    this._mmT = (this._mmT || 0) + dt;
    if (this._mmT > 0.125) {   // v0.9.0: sab tiers par 8Hz (invisible CPU win)
      this._mmT = 0;
      this.ui.drawMinimap({
      extent: UP_EXTENT,
      roadsX: this.city.ROADS,
      roadsZ: this.city.ROADS,
      player: { x: px, z: pz, yaw: this._mapYaw() },
      car: null,
      vehicles: this.vehicles.map((v) => ({
        x: v.body.position.x, z: v.body.position.z, active: v === this.activeVehicle && this.mode === 'car',
      })),
      traffic: this.traffic.minimapData(),
      pickups: this.city.pickups.map((p) => ({ x: p.x, z: p.z, taken: p.taken })),
      targets: this.range.minimapData(),
      gang: this.gang.thugs,
      police: this.police.units,
      marker: this.missionMarker ? { x: this.missionMarker.x, z: this.missionMarker.z } : null,
    });
    }
    // phone open ho to bada map + stats bhi refresh (8Hz hi sahi)
    if (this._phoneOpen) {
      this.ui.drawPhoneMap({
        extent: UP_EXTENT,
        roadsX: this.city.ROADS,
        roadsZ: this.city.ROADS,
        player: { x: px, z: pz, yaw: this._mapYaw() },
        pickups: this.city.pickups.map((p) => ({ x: p.x, z: p.z, taken: p.taken })),
        gang: this.gang.thugs,
        police: this.police.units,
        marker: this.missionMarker ? { x: this.missionMarker.x, z: this.missionMarker.z } : null,
      });
      this.ui.setPhoneStats([
        ['VERSION', 'v0.10.0 — CITY OF SHADOWS'],
        ['CASH', '₹ ' + this.money.toLocaleString('en-IN')],
        ['HEALTH', Math.max(0, Math.round(this.health)) + ' / 100'],
        ['WANTED', '★'.repeat(this.police.wanted) || 'CLEAN'],
        ['GANG KILLS', String(this.gang.kills)],
        ['RANGE HITS', String(this.rangeHits || 0)],
        ['CRATES', String(this.cratesDestroyed || 0)],
        ['TIME OF DAY', (this.env && this.env.state && this.env.state.timeName) || '—'],
        ['SEASON', this.env && this.env.seasonLabel ? this.env.seasonLabel() : '—'],
        ['FPS', this.quality ? this.quality.fps.toFixed(0) : '—'],
      ]);
    }
  }

  _mapYaw() {
    let fx, fz;
    if (this.mode === 'car') {
      const f = this.activeVehicle.getForwardVector(new THREE.Vector3());
      fx = f.x; fz = f.z;
    } else {
      fx = -Math.sin(this.player.facing); fz = -Math.cos(this.player.facing);
    }
    return Math.atan2(fx, -fz);
  }
}
