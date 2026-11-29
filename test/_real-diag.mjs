// REAL gameplay diagnostic — rendering ON, actual screenshots, audio check
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'http://localhost:3002';
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--mute-audio'],
});
const page = await browser.newPage({ viewport: { width: 480, height: 220 } });
page.setDefaultTimeout(90000);

const results = {};
const snap = async (name) => {
  await page.screenshot({ path: 'shots/diag-' + name + '.png', timeout: 90000 });
  const sz = fs.statSync('shots/diag-' + name + '.png').size;
  console.log(`  snap ${name}: ${sz} bytes`);
  return sz;
};

await page.goto(BASE + '/', { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);

// 1. START SCREEN
await snap('start');
const startState = await page.evaluate(() => {
  const play = document.getElementById('v-play');
  const start = document.getElementById('v-start');
  return {
    playVisible: play ? getComputedStyle(play).display !== 'none' : false,
    startVisible: start ? getComputedStyle(start).display !== 'none' : false,
    hasLogo: !!document.querySelector('#v-start img, #v-start .logo-img'),
    bodyBg: getComputedStyle(document.body).backgroundColor,
  };
});
console.log('START:', JSON.stringify(startState));

// 2. CLICK PLAY — actually boot the game
await page.click('#v-play');
await page.waitForTimeout(8000);
await snap('boot');

const bootState = await page.evaluate(() => {
  const g = window.velara;
  if (!g) return { error: 'no velara' };
  return {
    state: g.state,
    mode: g.mode,
    playerPos: [g.player.body.position.x.toFixed(1), g.player.body.position.z.toFixed(1)],
    heroGLB: !!g.player.heroGLB,
    heroVisible: g.player.heroGLB ? g.player.heroGLB.visible : 'no-glb',
    proceduralVisible: g.player.group.children.some(c => c.visible && c !== g.player.heroGLB),
    sceneChildren: g.scene.children.length,
    trafficCars: g.traffic?.cars?.length || 0,
    gangThugs: g.gang?.thugs?.length || 0,
    audioCtx: g.audio.ctx ? g.audio.ctx.state : 'null',
    audioSamples: g.audio.samples ? Object.keys(g.audio.samples).length : 0,
    audioMusicOn: g.audio.musicOn,
    fps: g.quality?.fps?.toFixed(0) || '?',
    tier: g.quality?.tier || '?',
    pixelRatio: g.quality?.pixelRatio?.toFixed(2) || '?',
  };
});
console.log('BOOT:', JSON.stringify(bootState, null, 2));
results.boot = bootState;

// 3. MOVEMENT TEST — actually move the player and check feel
console.log('\n=== MOVEMENT TEST ===');
const moveTest = await page.evaluate(() => {
  const g = window.velara;
  const p = g.player;
  const startX = p.body.position.x, startZ = p.body.position.z;
  // simulate walking forward for 2 seconds
  const input = g.input;
  const oldState = g.state;
  g.state = 'playing';
  // force forward input
  input.x = 0; input.z = -1; input.sprint = false;
  let maxSpeed = 0;
  for (let i = 0; i < 120; i++) {
    g._update(1/60);
    const sp = Math.hypot(p.body.velocity.x, p.body.velocity.z);
    maxSpeed = Math.max(maxSpeed, sp);
  }
  const endX = p.body.position.x, endZ = p.body.position.z;
  const dist = Math.hypot(endX - startX, endZ - startZ);
  // stop
  input.x = 0; input.z = 0;
  let stopSpeed = maxSpeed;
  for (let i = 0; i < 60; i++) {
    g._update(1/60);
    stopSpeed = Math.hypot(p.body.velocity.x, p.body.velocity.z);
    if (stopSpeed < 0.1) break;
  }
  input.x = 0; input.z = 0;
  return {
    distMoved: dist.toFixed(2),
    maxSpeed: maxSpeed.toFixed(2),
    expectedSpeed: 4.3,
    stopSpeed: stopSpeed.toFixed(3),
    stopFrames: '?',
    grounded: p.grounded,
    facing: p.facing.toFixed(2),
  };
});
console.log('MOVE:', JSON.stringify(moveTest, null, 2));
await snap('after-move');
results.move = moveTest;

// 4. COMBAT/FIRING TEST
console.log('\n=== FIRING TEST ===');
const fireTest = await page.evaluate(() => {
  const g = window.velara;
  const w = g.weapons;
  // aim + fire
  g.player.aiming = true;
  g.player.aimPitch = 0;
  let shots = 0;
  const ammoBefore = w.ammo;
  w.setTrigger(true);
  for (let i = 0; i < 30; i++) {
    g._update(1/60);
    if (w.ammo < ammoBefore) shots++;
  }
  w.setTrigger(false);
  g.player.aiming = false;
  const tracers = w.tracers ? w.tracers.filter(t => t.mesh.visible).length : 0;
  return {
    ammoBefore, ammoAfter: w.ammo, shots,
    weaponType: w.current?.name || '?',
    tracersVisible: tracers,
    muzzleFlash: !!w.flash,
  };
});
console.log('FIRE:', JSON.stringify(fireTest, null, 2));
await snap('after-fire');
results.fire = fireTest;

// 5. AUDIO CHECK — does audio actually work?
console.log('\n=== AUDIO CHECK ===');
const audioTest = await page.evaluate(() => {
  const g = window.velara;
  const a = g.audio;
  if (!a.ctx) return { error: 'no audio context' };
  // try playing a sound
  a.blip();
  a.shot('pistol');
  return {
    ctxState: a.ctx.state,
    ctxTime: a.ctx.currentTime.toFixed(2),
    masterGain: a.master?.gain?.value,
    musicGain: a.musicGain?.gain?.value,
    sfxGain: a.sfxGain?.gain?.value,
    samplesLoaded: a.samples ? Object.keys(a.samples).length : 0,
    sampleNames: a.samples ? Object.keys(a.samples) : [],
    engineActive: a.engGain?.gain?.value,
    musicPlaying: a.musicPlaying,
    musicStep: a.step,
  };
});
console.log('AUDIO:', JSON.stringify(audioTest, null, 2));
results.audio = audioTest;

// 6. POLICE TEST
console.log('\n=== POLICE TEST ===');
const policeTest = await page.evaluate(() => {
  const g = window.velara;
  g.police.clear();
  g.police.reportCrime(2);
  for (let i = 0; i < 120; i++) g._update(1/60);
  const result = {
    wanted: g.police.wanted,
    unitsSpawned: g.police.units.length,
    unitPositions: g.police.units.map(u => [
      u.body.position.x.toFixed(0), u.body.position.z.toFixed(0)
    ]),
  };
  g.police.clear();
  return result;
});
console.log('POLICE:', JSON.stringify(policeTest, null, 2));
results.police = policeTest;

// 7. VISUAL QUALITY — what does the scene actually look like?
console.log('\n=== VISUAL ANALYSIS ===');
const visual = await page.evaluate(() => {
  const g = window.velara;
  // count visible objects by type
  let buildings = 0, vehicles = 0, characters = 0, lights = 0, props = 0;
  g.scene.traverse((o) => {
    if (!o.visible) return;
    if (o.isMesh) {
      if (o.geometry?.type === 'BoxGeometry' || o.geometry?.type === 'ExtrudeGeometry') buildings++;
      if (o.gameTag === 'traffic' || o.gameTag === 'police') vehicles++;
    }
    if (o.isLight) lights++;
  });
  // sky color (top of screen)
  const renderer = g.renderer;
  return {
    buildings, vehicles, lights,
    sceneChildren: g.scene.children.length,
    envTime: g.env?.state?.timeName,
    envSeason: g.env?.season,
    fogColor: g.scene.fog?.color?.getHexString(),
    fogDensity: g.scene.fog?.density?.toFixed(4),
    bgColor: renderer ? '#' + renderer.getClearColor(new THREE.Color()).getHexString() : '?',
    cameraPos: [g.camera.position.x.toFixed(1), g.camera.position.y.toFixed(1), g.camera.position.z.toFixed(1)],
    cameraTarget: g.cameraRig ? 'has-rig' : 'no-rig',
  };
});
console.log('VISUAL:', JSON.stringify(visual, null, 2));
results.visual = visual;
await snap('gameplay-final');

await browser.close();
console.log('\n=== DIAGNOSTIC COMPLETE ===');
fs.writeFileSync('test/_diag-report.json', JSON.stringify(results, null, 2));
