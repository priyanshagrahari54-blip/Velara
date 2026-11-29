// COMPREHENSIVE self-play test — render ON, screenshots, pixel analysis
// every stage. Find ALL issues myself, no user feedback needed.
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'http://localhost:3002';
const issues = [];
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--mute-audio'],
});
const page = await browser.newPage({ viewport: { width: 480, height: 220 } });
page.setDefaultTimeout(60000);
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));

// pixel analysis helper — analyze regions of screen
const analyze = async (file) => {
  const b64 = fs.readFileSync('shots/' + file).toString('base64');
  return page.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const w = c.width, h = c.height;
    const full = ctx.getImageData(0, 0, w, h).data;
    // analyze regions: top (sky), middle (world), bottom (ground/HUD)
    const regions = {};
    for (const [name, y0, y1] of [['sky', 0, 0.3], ['mid', 0.3, 0.7], ['ground', 0.7, 1.0]]) {
      const sy = Math.floor(h * y0), ey = Math.floor(h * y1);
      let r=0,g=0,b=0,n=0,dark=0;
      for (let y = sy; y < ey; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          r += full[i]; g += full[i+1]; b += full[i+2]; n++;
          if ((full[i]+full[i+1]+full[i+2])/3 < 25) dark++;
        }
      }
      regions[name] = { meanRGB: [Math.round(r/n), Math.round(g/n), Math.round(b/n)], darkPct: +(dark/n*100).toFixed(1) };
    }
    return { w, h, regions };
  }, b64);
};

const snap = async (name) => {
  await page.screenshot({ path: 'shots/' + name + '.png', timeout: 60000 });
  const a = await analyze(name + '.png');
  console.log(`\n[${name}] ${a.w}x${a.h}`);
  for (const [r, d] of Object.entries(a.regions)) {
    console.log(`  ${r}: RGB=${d.meanRGB} dark=${d.darkPct}%`);
  }
  return a;
};

console.log('=== 1. START SCREEN ===');
await page.goto(BASE + '/', { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);
await snap('t-start');
const startInfo = await page.evaluate(() => {
  const s = document.getElementById('v-start');
  const play = document.getElementById('v-play');
  const logo = document.querySelector('#v-start img');
  return { startVisible: s && getComputedStyle(s).display !== 'none',
    playExists: !!play, logoExists: !!logo, logoSrc: logo?.src?.slice(-30) };
});
console.log('Start:', JSON.stringify(startInfo));
if (!startInfo.logoExists) issues.push('Start screen: no logo image');

console.log('\n=== 2. BOOT / GAMEPLAY ===');
await page.click('#v-play');
await page.waitForTimeout(8000);
await snap('t-boot');
const boot = await page.evaluate(() => {
  const g = window.velara;
  if (!g) return { error: 'no game' };
  const p = g.player;
  return {
    state: g.state, mode: g.mode,
    heroGLB: !!p.heroGLB, heroVisible: p.heroGLB?.visible,
    proceduralVisible: p.group.children.some(c => c.visible && c !== p.heroGLB),
    playerPos: [p.body.position.x.toFixed(1), p.body.position.z.toFixed(1)],
    sceneChildren: g.scene.children.length,
    trafficCars: g.traffic?.cars?.length,
    gangThugs: g.gang?.thugs?.length,
    pedCount: g.peds?.count,
    fps: g.quality?.fps?.toFixed(0),
    tier: g.quality?.tier,
    camDist: g.cameraRig?.dist,
    camPitch: g.cameraRig?.pitch?.toFixed(2),
    camFov: g.cameraRig?.fovCurrent?.toFixed(0),
    audioCtx: g.audio?.ctx?.state,
    audioSamples: g.audio?.samples ? Object.keys(g.audio.samples).length : 0,
    musicGain: g.audio?.musicGain?.gain?.value,
  };
});
console.log('Boot:', JSON.stringify(boot, null, 2));
if (boot.heroGLB && !boot.heroVisible) issues.push('Hero GLB loaded but NOT visible');
if (!boot.heroGLB) issues.push('Hero GLB not loaded');
if (boot.trafficCars < 3) issues.push('Traffic too sparse: ' + boot.trafficCars);

console.log('\n=== 3. MOVEMENT (all 4 directions + sprint) ===');
const move = await page.evaluate(() => {
  const g = window.velara;
  const p = g.player.body;
  const dirs = { Fwd: 'KeyW', Back: 'KeyS', Right: 'KeyD', Left: 'KeyA' };
  const results = {};
  for (const [name, key] of Object.entries(dirs)) {
    const sx = p.position.x, sz = p.position.z;
    let maxSp = 0;
    g.input.keys[key] = true;
    for (let i = 0; i < 90; i++) {
      g._update(1/60);
      maxSp = Math.max(maxSp, Math.hypot(p.velocity.x, p.velocity.z));
    }
    g.input.keys[key] = false;
    const dist = Math.hypot(p.position.x - sx, p.position.z - sz);
    results[name] = { dist: +dist.toFixed(2), maxSp: +maxSp.toFixed(2) };
    // stop + reset
    for (let i = 0; i < 30; i++) g._update(1/60);
    p.position.set(10, 1.1, -10);
    p.velocity.set(0, 0, 0);
    for (let i = 0; i < 5; i++) g._update(1/60);
  }
  // sprint
  const sx = p.position.x, sz = p.position.z;
  g.input.keys.KeyW = true;
  g.input.keys.ShiftLeft = true;
  let maxRun = 0;
  for (let i = 0; i < 90; i++) {
    g._update(1/60);
    maxRun = Math.max(maxRun, Math.hypot(p.velocity.x, p.velocity.z));
  }
  g.input.keys.KeyW = false;
  g.input.keys.ShiftLeft = false;
  results.Sprint = { dist: +Math.hypot(p.position.x-sx, p.position.z-sz).toFixed(2), maxSp: +maxRun.toFixed(2) };
  return results;
});
console.log('Movement:', JSON.stringify(move, null, 2));
for (const [dir, r] of Object.entries(move)) {
  if (r.dist < 2.0) issues.push(`Movement ${dir}: only ${r.dist}m in 1.5s — STUCK`);
  if (r.maxSp < 1.0) issues.push(`Movement ${dir}: max speed ${r.maxSp} — too slow`);
}

console.log('\n=== 4. FIRING ===');
const fire = await page.evaluate(() => {
  const g = window.velara;
  const w = g.weapons;
  const m0 = w.ammoState.mag;
  g.input.mouse.aim = true;
  g.input.mouse.fire = true;
  for (let i = 0; i < 120; i++) g._update(1/60);
  g.input.mouse.fire = false;
  g.input.mouse.aim = false;
  const tracers = w.tracers?.filter(t => t.mesh.visible).length || 0;
  return { weapon: w.weapon.name, magBefore: m0, magAfter: w.ammoState.mag,
    shotsFired: w.shotsFired, tracersVisible: tracers,
    flashLight: w.flashLight?.intensity || 0 };
});
console.log('Firing:', JSON.stringify(fire, null, 2));
if (fire.magAfter >= fire.magBefore) issues.push('Firing: no ammo consumed — not firing');
if (fire.tracersVisible === 0) issues.push('Firing: no visible tracers');
await snap('t-fire');

console.log('\n=== 5. CAR DRIVING ===');
const drive = await page.evaluate(() => {
  const g = window.velara;
  // teleport near first car
  const v = g.vehicles[0];
  g.player.body.position.set(v.body.position.x + 2, 1.1, v.body.position.z + 2);
  g.player.body.velocity.set(0, 0, 0);
  for (let i = 0; i < 10; i++) g._update(1/60);
  // enter
  g.input.keys.KeyE = true;
  for (let i = 0; i < 10; i++) g._update(1/60);
  g.input.keys.KeyE = false;
  for (let i = 0; i < 30; i++) g._update(1/60);
  const entered = g.mode === 'car';
  // drive forward
  let maxSpeed = 0;
  if (entered) {
    g.input.keys.KeyW = true;
    for (let i = 0; i < 180; i++) {
      g._update(1/60);
      maxSpeed = Math.max(maxSpeed, g.activeVehicle.getSpeedKmh());
    }
    g.input.keys.KeyW = false;
  }
  return { entered, maxSpeed: +maxSpeed.toFixed(1), mode: g.mode,
    carName: g.activeVehicle?.preset?.name };
});
console.log('Driving:', JSON.stringify(drive, null, 2));
if (!drive.entered) issues.push('Cannot enter car');
if (drive.entered && drive.maxSpeed < 20) issues.push('Car too slow: ' + drive.maxSpeed + ' kmh');
await snap('t-drive');

console.log('\n=== 6. NIGHT ===');
await page.evaluate(() => {
  const g = window.velara;
  if (g.mode === 'car') { g.toggleCar(); }
  g.env.setTime('night');
  g.env.update(3, g.camera);
  for (let i = 0; i < 10; i++) g._update(1/60);
});
await page.waitForTimeout(1500);
await snap('t-night');
const nightInfo = await page.evaluate(() => {
  const g = window.velara;
  return { timeName: g.env.state.timeName,
    lampIntensity: g.env.state.lampIntensity,
    windowGlow: g.env.state.windowGlow,
    exposure: g.env.state.exposure?.toFixed(2) };
});
console.log('Night:', JSON.stringify(nightInfo));

console.log('\n=== 7. DAY ===');
await page.evaluate(() => {
  const g = window.velara;
  g.env.setTime('day');
  g.env.update(3, g.camera);
  for (let i = 0; i < 10; i++) g._update(1/60);
});
await page.waitForTimeout(1500);
await snap('t-day');

console.log('\n=== 8. PHONE UI ===');
const phone = await page.evaluate(() => {
  const g = window.velara;
  g.ui.togglePhone(true);
  // check tabs
  const tabs = document.querySelectorAll('.ph-tab');
  const mapCanvas = document.getElementById('v-phonemap');
  return { phoneOpen: g.ui.phoneOpen, tabCount: tabs.length,
    mapCanvasExists: !!mapCanvas };
});
console.log('Phone:', JSON.stringify(phone, null, 2));
if (!phone.phoneOpen) issues.push('Phone UI not opening');
await snap('t-phone');
await page.evaluate(() => window.velara.ui.togglePhone(false));

// console errors
const bad = errors.filter(e => !/favicon|Download the Three|DevTools|WebGL/i.test(e));
console.log('\n=== CONSOLE ERRORS: ' + bad.length + ' ===');
bad.slice(0, 5).forEach(e => console.log('  ' + e.slice(0, 200)));

await browser.close();

console.log('\n========== ISSUES FOUND ==========');
if (issues.length === 0) console.log('NONE');
issues.forEach((iss, i) => console.log(`  ${i+1}. ${iss}`));
fs.writeFileSync('test/_issues.json', JSON.stringify(issues, null, 2));
