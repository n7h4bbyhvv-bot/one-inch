export class FixedClock {
  accumulator = 0;
  readonly stepMs = 1000 / 60;
  update(delta: number, step: () => void) {
    // A hidden tab pauses via visibilitychange; bound catch-up after a stalled render.
    this.accumulator += Math.min(delta, 100);
    while (this.accumulator + 1e-7 >= this.stepMs) {
      step();
      this.accumulator = Math.max(0, this.accumulator - this.stepMs);
    }
  }
  reset() {
    this.accumulator = 0;
  }
}
