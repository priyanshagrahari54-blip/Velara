// REAL diagnostic v2 — proper input simulation (keys + mouse), audio check
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'http://localhost:3002';
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--mute-audio'],
});
const page = await browser.newPage({ viewport: { width: 480, height: 220 } });
page.setDefaultTimeout(90000);
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));

await page.goto(BASE + '/', { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);
await page.click('#v-play');
await page.waitForTimeout(8000);

// === MOVEMENT (proper: set keys) ===
console.log('\n=== MOVEMENT (KeyW) ===');
const move = await page.evaluate(() => {
  const g = window.velara;
  g.input.keys.KeyW = true;  // forward
  const sx = g.player.body.position.x, sz = g.player.body.position.z;
  let maxSp = 0;
  for (let i = 0; i < 120; i++) {
    g._update(1/60);
    maxSp = Math.max(maxSp, Math.hypot(g.player.body.velocity.x, g.player.body.velocity.z));
  }
  const dist = Math.hypot(g.player.body.position.x - sx, g.player.body.position.z - sz);
  // sprint
  g.input.keys.ShiftLeft = true;
  let maxRun = 0;
  for (let i = 0; i < 120; i++) {
    g._update(1/60);
    maxRun = Math.max(maxRun, Math.hypot(g.player.body.velocity.x, g.player.body.velocity.z));
  }
  const runDist = Math.hypot(g.player.body.position.x - sx, g.player.body.position.z - sz);
  // stop
  g.input.keys.KeyW = false; g.input.keys.ShiftLeft = false;
  let stopSp = maxRun;
  let stopFrames = 0;
  for (let i = 0; i < 120; i++) {
    g._update(1/60);
    stopSp = Math.hypot(g.player.body.velocity.x, g.player.body.velocity.z);
    stopFrames++;
    if (stopSp < 0.1) break;
  }
  return { walkDist: +dist.toFixed(2), walkMaxSp: +maxSp.toFixed(2),
    runMaxSp: +maxRun.toFixed(2), runDist: +runDist.toFixed(2),
    expectedWalk: 4.3, expectedRun: 7.4, stopFrames, grounded: g.player.grounded };
});
console.log(JSON.stringify(move, null, 2));

// === FIRING (proper: mouse.aim + mouse.fire) ===
console.log('\n=== FIRING (aim + fire) ===');
const fire = await page.evaluate(() => {
  const g = window.velara;
  const w = g.weapons;
  const ammoBefore = w.ammo;
  g.input.mouse.aim = true;   // RMB hold
  g.input.mouse.fire = true;  // LMB hold
  let shots = 0;
  for (let i = 0; i < 60; i++) {
    g._update(1/60);
    if (w.ammo < ammoBefore - shots) shots = ammoBefore - w.ammo;
  }
  g.input.mouse.fire = false;
  g.input.mouse.aim = false;
  const tracers = w.tracers ? w.tracers.filter(t => t.mesh.visible).length : 0;
  return { ammoBefore, ammoAfter: w.ammo, shotsFired: shots,
    weaponName: w.current?.name || w.current?.type || '?',
    weaponList: w.list?.map(x => x.name || x.type) || [],
    tracersVisible: tracers };
});
console.log(JSON.stringify(fire, null, 2));

// === AUDIO (check if samples can load without webdriver guard) ===
console.log('\n=== AUDIO ===');
const audio = await page.evaluate(async () => {
  const g = window.velara;
  const a = g.audio;
  // webdriver check
  const wd = navigator.webdriver;
  // try loading samples manually (bypass guard)
  const testNames = ['siren_loop', 'footstep_01', 'horn', 'pickup'];
  const loaded = {};
  for (const n of testNames) {
    try {
      const res = await fetch(`assets/audio/${n}.wav`);
      loaded[n] = res.ok ? (await res.arrayBuffer()).byteLength : 'fetch-fail:' + res.status;
    } catch(e) { loaded[n] = 'error:' + e.message; }
  }
  return { webdriver: wd, ctxState: a.ctx?.state, ctxTime: a.ctx?.currentTime?.toFixed(1),
    samplesLoaded: a.samples ? Object.keys(a.samples).length : 0,
    musicStep: a.step, musicOn: a.musicOn,
    fetchResults: loaded };
});
console.log(JSON.stringify(audio, null, 2));

// === VISUAL (without THREE reference) ===
console.log('\n=== VISUAL ===');
const visual = await page.evaluate(() => {
  const g = window.velara;
  let meshes = 0, lights = 0, visibleMeshes = 0;
  g.scene.traverse(o => {
    if (o.isMesh) { meshes++; if (o.visible) visibleMeshes++; }
    if (o.isLight) lights++;
  });
  return { sceneChildren: g.scene.children.length, totalMeshes: meshes,
    visibleMeshes, lights,
    envTime: g.env?.state?.timeName, envSeason: g.env?.season,
    fogDensity: g.scene.fog?.density?.toFixed(4),
    cameraPos: [g.camera.position.x.toFixed(1), g.camera.position.y.toFixed(1), g.camera.position.z.toFixed(1)],
    playerMesh: g.player.heroGLB ? 'GLB-loaded' : 'procedural-boxes',
    fps: g.quality?.fps?.toFixed(0), tier: g.quality?.tier,
    trafficCount: g.traffic?.cars?.length, gangCount: g.gang?.thugs?.length,
    pedCount: g.peds?.count };
});
console.log(JSON.stringify(visual, null, 2));

// screenshot
await page.screenshot({ path: 'shots/diag-gameplay.png', timeout: 90000 });
console.log('screenshot saved');

// console errors
const bad = errors.filter(e => !/favicon|Download the Three|DevTools|WebGL/i.test(e));
console.log('\n=== CONSOLE ERRORS: ' + bad.length + ' ===');
bad.slice(0, 10).forEach(e => console.log('  ' + e.slice(0, 200)));

await browser.close();
console.log('\nDONE');
