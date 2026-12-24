/** One number that follows another: it can be pushed, and swings back. */
export class Swing {
  now: number;
  to: number;
  speed = 0;
  stiff: number;
  slack: number;
  constructor(start: number, stiff = 180, slack = 17) {
    [this.now, this.to, this.stiff, this.slack] = [start, start, stiff, slack];
  }
  /** Whether it's still on its way. */
  step(seconds: number) {
    for (let left = seconds; left > 0; left -= 1 / 240) {
      const part = Math.min(left, 1 / 240);
      this.speed += ((this.to - this.now) * this.stiff - this.speed * this.slack) * part;
      this.now += this.speed * part;
    }
    if (Math.abs(this.to - this.now) < 0.0008 * (1 + Math.abs(this.to)) && Math.abs(this.speed) < 0.01 * (1 + Math.abs(this.to))) {
      [this.now, this.speed] = [this.to, 0];
      return false;
    }
    return true;
  }
  put(to: number) {
    [this.now, this.to, this.speed] = [to, to, 0];
  }
}
