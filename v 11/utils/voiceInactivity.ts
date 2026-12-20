export class VoiceInactivity {
  private elapsed = 0;
  private lastTick: number | null = null;
  private armed = false;
  private reminded = false;
  private awaitingReminder = false;

  reset() {
    this.elapsed = 0;
    this.lastTick = null;
    this.armed = false;
    this.reminded = false;
    this.awaitingReminder = false;
  }

  userActivity() {
    this.elapsed = 0;
    this.reminded = false;
    this.awaitingReminder = false;
    this.lastTick = null;
  }

  assistantTurnStarted() {
    if (!this.reminded) this.elapsed = 0;
    this.lastTick = null;
  }

  assistantTurnEnded() {
    this.armed = true;
    this.awaitingReminder = false;
    this.lastTick = null;
  }

  tick(now: number, paused: boolean): 'remind' | 'disconnect' | null {
    if (!this.armed || paused || this.awaitingReminder) {
      this.lastTick = null;
      return null;
    }
    if (this.lastTick !== null) this.elapsed += Math.max(0, now - this.lastTick);
    this.lastTick = now;
    if (this.reminded && this.elapsed >= 20_000) {
      this.armed = false;
      return 'disconnect';
    }
    if (!this.reminded && this.elapsed >= 15_000) {
      this.reminded = true;
      this.awaitingReminder = true;
      this.lastTick = null;
      return 'remind';
    }
    return null;
  }
}
