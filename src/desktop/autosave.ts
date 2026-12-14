import type { Character } from '../shared/characters.js';

/** Coalesces snapshots, serializes disk writes, and retries failed saves without losing the latest state. */
export class PersonalAutosave {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running: Promise<void> | undefined;
  private dirty = false;
  private stopped = false;
  private fingerprint = '';
  constructor(
    private read: () => Character | undefined,
    private write: (card: Character) => Promise<void>,
    private status: (message: string) => void,
    private delay = 600,
  ) {}
  changed() {
    if (this.stopped) return;
    this.dirty = true;
    if (!this.timer && !this.running)
      this.timer = setTimeout(() => {
        this.timer = undefined;
        void this.flush().catch(() => {});
      }, this.delay);
  }
  async flush(): Promise<void> {
    clearTimeout(this.timer);
    this.timer = undefined;
    if (this.running) {
      await this.running;
      if (this.dirty) return this.flush();
      return;
    }
    const operation = async () => {
      while (this.dirty && !this.stopped) {
        this.dirty = false;
        const remote = this.read();
        if (!remote) continue;
        const signature = JSON.stringify(remote);
        if (signature === this.fingerprint) continue;
        try {
          await this.write(structuredClone(remote));
          this.fingerprint = signature;
          this.status('Karta zapisana na tym komputerze');
        } catch (error) {
          this.dirty = true;
          this.status('Nie zapisano karty lokalnie · ponawiam zapis');
          throw error;
        }
      }
    };
    const run = operation();
    this.running = run;
    try {
      await run;
    } finally {
      this.running = undefined;
      if (this.dirty && !this.stopped && !this.timer)
        this.timer = setTimeout(() => {
          this.timer = undefined;
          void this.flush().catch(() => {});
        }, 3000);
    }
  }
  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    this.timer = undefined;
  }
}
