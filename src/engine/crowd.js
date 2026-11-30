// =============================================================================
// CROWD DENSITY ENGINE — Dynamic pedestrian spawning by location/time
// Downtown core = dense crowds, suburbs = sparse, night = fewer people,
// rush hour = max density. Reacts to gunfire (panic dispersal).
// =============================================================================

export class CrowdDensityEngine {
  constructor(pedSystem, player, time) {
    this.peds = pedSystem;
    this.player = player;
    this.time = time; // { hour: 0-24 }
    this.baseCount = pedSystem?.peds?.length || 28;
    this.maxCount = this.baseCount * 1.5;
    this.minCount = Math.floor(this.baseCount * 0.3);
    this._checkT = 0;
    this._panicMode = false;
    this._panicT = 0;
  }

  /** Trigger panic — people flee */
  panic(duration = 10) {
    this._panicMode = true;
    this._panicT = duration;
  }

  /** Get desired crowd count based on time + location */
  getDesiredCount() {
    if (!this.time) return this.baseCount;
    const hour = this.time.hour || 12;

    // Time-based density curve
    // Night (22-6): 30%, Morning rush (7-9): 120%, Day (10-17): 80%, Evening rush (18-21): 100%
    let timeFactor;
    if (hour >= 22 || hour < 6) timeFactor = 0.3;
    else if (hour >= 7 && hour < 10) timeFactor = 1.2;
    else if (hour >= 10 && hour < 18) timeFactor = 0.8;
    else timeFactor = 1.0;

    // Panic mode — crowd disperses
    if (this._panicMode) timeFactor *= 0.2;

    return Math.floor(this.baseCount * timeFactor);
  }

  update(dt) {
    this._checkT += dt;

    // Panic timer
    if (this._panicMode) {
      this._panicT -= dt;
      if (this._panicT <= 0) this._panicMode = false;
    }

    // Adjust crowd every 5 seconds
    if (this._checkT > 5) {
      this._checkT = 0;
      const desired = this.getDesiredCount();
      const current = this.peds?.peds?.length || 0;
      if (current < desired) {
        // Spawn more peds (the ped system handles this via its recycle logic)
        this.peds._desiredCount = desired;
      } else if (current > desired + 2) {
        this.peds._desiredCount = desired;
      }
    }
  }
}
