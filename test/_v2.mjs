import { chromium } from 'playwright';
import fs from 'node:fs';
const browser = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 480, height: 220 } });
page.setDefaultTimeout(60000);
await page.goto('http://localhost:3002/', { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);
await page.click('#v-play');
await page.waitForTimeout(8000);

// screenshot
await page.screenshot({ path: 'shots/after-fix.png', timeout: 60000 });

// movement + camera check
const check = await page.evaluate(() => {
  const g = window.velara;
  const p = g.player.body;
  const cam = g.camera;
  const rig = g.cameraRig;
  // walk forward
  g.input.keys.KeyW = true;
  const sx = p.position.x, sz = p.position.z;
  let maxSp = 0;
  for (let i = 0; i < 120; i++) {
    g._update(1/60);
    maxSp = Math.max(maxSp, Math.hypot(p.velocity.x, p.velocity.z));
  }
  g.input.keys.KeyW = false;
  const dist = Math.hypot(p.position.x - sx, p.position.z - sz);
  return {
    moveDist: +dist.toFixed(2), maxSp: +maxSp.toFixed(2),
    cameraDist: rig.dist, cameraPitch: +rig.pitch.toFixed(3),
    cameraFov: +rig.fovCurrent.toFixed(0),
    cameraPos: [cam.position.x.toFixed(1), cam.position.y.toFixed(1), cam.position.z.toFixed(1)],
    playerPos: [p.position.x.toFixed(1), p.position.z.toFixed(1)],
    tier: g.quality.tier, fps: g.quality.fps.toFixed(0),
    musicGain: g.audio.musicGain?.gain?.value,
  };
});
console.log(JSON.stringify(check, null, 2));

// pixel analysis
const pix = await page.evaluate(async () => {
  const b64 = await new Promise(res => {
    const c = document.createElement('canvas');
    c.width = 480; c.height = 220;
    const ctx = c.getContext('2d');
    // read from game canvas
    const gc = window.velara.renderer.domElement;
    ctx.drawImage(gc, 0, 0, 480, 220);
    res(c.toDataURL());
  });
  return b64.slice(0, 50) + '...';
});
// analyze brightness
const bright = await page.evaluate(() => {
  const gc = window.velara.renderer.domElement;
  const c = document.createElement('canvas');
  c.width = gc.width; c.height = gc.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(gc, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  let r=0,g=0,b=0,n=c.width*c.height;
  for (let i = 0; i < d.length; i += 4) { r+=d[i]; g+=d[i+1]; b+=d[i+2]; }
  return { meanRGB: [Math.round(r/n), Math.round(g/n), Math.round(b/n)], w: c.width, h: c.height };
});
console.log('BRIGHTNESS:', JSON.stringify(bright));

await browser.close();
