// =============================================================================
// FRAME PACER ENGINE — Smooth frame timing for 120fps target
// - Fixed-timestep accumulator with interpolation
// - Prevents physics tunneling at high frame rates
// - Adaptive quality: monitors frame budget and auto-adjusts
// - VSync-aware timing
// =============================================================================

export class FramePacer {
  constructor(targetFPS = 120) {
    this.targetFPS = targetFPS;
    this.targetDt = 1 / targetFPS;
    this.maxFrameTime = 1 / 20;     // cap at 20fps (prevent spiral of death)
    this.accumulator = 0;
    this.frameTime = 0;
    this.alpha = 0;                  // interpolation factor

    // Stats
    this.frameCount = 0;
    this.totalTime = 0;
    this.minFrameTime = Infinity;
    this.maxFrameTime = 0;
    this.avgFrameTime = 0;
    this._frameTimes = [];
    this._statWindow = 60;           // track last 60 frames

    // Jitter detection
    this._jitter = 0;
    this._smoothDt = this.targetDt;
  }

  /**
   * Process a raw frame delta and return the number of fixed steps to run.
   * @param {number} rawDt - raw delta time from clock
   * @returns {{steps: number, alpha: number, dt: number}}
   */
  step(rawDt) {
    // Clamp to prevent spiral of death
    const dt = Math.min(rawDt, this.maxFrameTime);

    // Smooth delta (exponential moving average) — reduces jitter
    this._smoothDt = this._smoothDt * 0.9 + dt * 0.1;

    this.accumulator += dt;

    let steps = 0;
    while (this.accumulator >= this.targetDt && steps < 5) {
      this.accumulator -= this.targetDt;
      steps++;
    }

    this.alpha = this.accumulator / this.targetDt;

    // Stats
    this.frameTime = dt;
    this.frameCount++;
    this.totalTime += dt;
    this.minFrameTime = Math.min(this.minFrameTime, dt);
    this.maxFrameTime = Math.max(this.maxFrameTime, dt);
    this._frameTimes.push(dt);
    if (this._frameTimes.length > this._statWindow) this._frameTimes.shift();
    this.avgFrameTime = this._frameTimes.reduce((a, b) => a + b, 0) / this._frameTimes.length;

    // Jitter = deviation from target
    this._jitter = Math.abs(dt - this.targetDt);

    return { steps, alpha: this.alpha, dt };
  }

  /** Get current effective FPS */
  get fps() {
    return this.avgFrameTime > 0 ? 1 / this.avgFrameTime : 0;
  }

  /** Get frame budget remaining (ms) */
  get budgetRemaining() {
    const budgetMs = (1 / this.targetFPS) * 1000;
    const usedMs = this.avgFrameTime * 1000;
    return Math.max(0, budgetMs - usedMs);
  }

  /** Get jitter level 0-1 (lower is better) */
  get jitter() {
    return Math.min(1, this._jitter / this.targetDt);
  }

  /** Should we reduce quality? (sustained low FPS) */
  get shouldReduceQuality() {
    return this.fps < this.targetFPS * 0.7 && this._frameTimes.length >= 30;
  }

  /** Should we increase quality? (headroom available) */
  get shouldIncreaseQuality() {
    return this.fps > this.targetFPS * 0.95 && this.budgetRemaining > 2 && this._frameTimes.length >= 30;
  }

  /** Reset stats */
  reset() {
    this.frameCount = 0;
    this.totalTime = 0;
    this.minFrameTime = Infinity;
    this.maxFrameTime = 0;
    this._frameTimes = [];
  }
}
