import { chromium } from 'playwright';
const browser = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 480, height: 220 } });
page.setDefaultTimeout(90000);
await page.goto('http://localhost:3002/', { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);
await page.click('#v-play');
await page.waitForTimeout(8000);

// MOVEMENT — 4 directions, 2 seconds each
const move = await page.evaluate(() => {
  const g = window.velara;
  const p = g.player.body.position;
  const dirs = { Forward: 'KeyW', Back: 'KeyS', Right: 'KeyD', Left: 'KeyA' };
  const results = {};
  for (const [name, key] of Object.entries(dirs)) {
    const sx = p.x, sz = p.z;
    let maxSp = 0;
    g.input.keys[key] = true;
    for (let i = 0; i < 120; i++) {
      g._update(1/60);
      maxSp = Math.max(maxSp, Math.hypot(g.player.body.velocity.x, g.player.body.velocity.z));
    }
    g.input.keys[key] = false;
    const dist = Math.hypot(p.x - sx, p.z - sz);
    results[name] = { dist: +dist.toFixed(2), maxSp: +maxSp.toFixed(2) };
    // reset to spawn
    p.set(10, 1.1, -10);
    g.player.body.velocity.set(0,0,0);
    for (let i = 0; i < 5; i++) g._update(1/60);
  }
  // sprint test
  const sx = p.x, sz = p.z;
  g.input.keys.KeyW = true;
  g.input.keys.ShiftLeft = true;
  let maxRun = 0;
  for (let i = 0; i < 120; i++) {
    g._update(1/60);
    maxRun = Math.max(maxRun, Math.hypot(g.player.body.velocity.x, g.player.body.velocity.z));
  }
  g.input.keys.KeyW = false; g.input.keys.ShiftLeft = false;
  const runDist = Math.hypot(p.x - sx, p.z - sz);
  results.Sprint = { dist: +runDist.toFixed(2), maxSp: +maxRun.toFixed(2), expected: 8.0 };
  return { spawn: [10, -10], results };
});
console.log('MOVEMENT:', JSON.stringify(move, null, 2));

// AUDIO samples
const audio = await page.evaluate(async () => {
  const g = window.velara;
  // manually trigger loadSamples and wait
  await g.audio.loadSamples();
  return { samples: Object.keys(g.audio.samples || {}), count: g.audio.samples ? Object.keys(g.audio.samples).length : 0 };
});
console.log('AUDIO:', JSON.stringify(audio, null, 2));

// FIRING
const fire = await page.evaluate(() => {
  const g = window.velara;
  const w = g.weapons;
  const magBefore = w.ammoState.mag;
  g.input.mouse.aim = true;
  g.input.mouse.fire = true;
  for (let i = 0; i < 120; i++) g._update(1/60);
  g.input.mouse.fire = false;
  g.input.mouse.aim = false;
  return { weapon: w.weapon.name, magBefore, magAfter: w.ammoState.mag, shots: w.shotsFired };
});
console.log('FIRING:', JSON.stringify(fire, null, 2));

await browser.close();
