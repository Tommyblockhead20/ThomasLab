/** Pausable timers. Every game timer goes through one scheduler so host pause freezes everything. */
interface Task {
  id: number;
  due: number;
  remaining: number;
  fn: () => void;
  handle: NodeJS.Timeout | null;
}

/** How long a clock that has reached zero still waits for answers on their way from a phone. */
export const GRACE_MS = 1000;

export class Scheduler {
  private tasks = new Map<number, Task>();
  private seq = 0;
  paused = false;
  /** The single visible phase timer. */
  phase: { id: number; total: number; label?: string; fixed?: boolean; /** Part of its time that the clock on screen doesn't show. */ grace: number; /** People are still answering, so it ends on time. */ answers?: boolean } | null = null;

  /** Whether the TV is still reading a line out. A fixed clock that runs out then stays at zero until it's done, or this long at most. */
  talking?: () => boolean;
  static MAX_WAIT_MS = 15_000;
  private waited = 0;

  constructor(private onError: (e: unknown) => void) {}

  private arm(t: Task) {
    t.handle = setTimeout(() => {
      if (this.phase?.id === t.id && this.phase.fixed && !this.phase.answers && this.waited < Scheduler.MAX_WAIT_MS && this.talking?.()) {
        this.waited += 200;
        this.phase.grace += 200;
        t.due = Date.now() + 200;
        return this.arm(t);
      }
      this.tasks.delete(t.id);
      if (this.phase?.id === t.id) this.phase = null;
      try {
        t.fn();
      } catch (e) {
        this.onError(e);
      }
    }, Math.max(0, t.due - Date.now()));
  }

  after(ms: number, fn: () => void): () => void {
    const t: Task = { id: ++this.seq, due: Date.now() + ms, remaining: ms, fn, handle: null };
    this.tasks.set(t.id, t);
    if (!this.paused) this.arm(t);
    return () => this.cancel(t.id);
  }

  cancel(id: number) {
    const t = this.tasks.get(id);
    if (t?.handle) clearTimeout(t.handle);
    this.tasks.delete(id);
    if (this.phase?.id === id) this.phase = null;
  }

  setPhase(ms: number, fn: () => void, label?: string, fixed?: boolean, grace = 0, answers = false) {
    this.clearPhase();
    let id = 0;
    const cancel = this.after(ms + grace, fn);
    id = this.seq;
    void cancel;
    this.waited = 0;
    this.phase = { id, total: ms, label, fixed, grace, answers };
  }

  clearPhase() {
    if (this.phase) this.cancel(this.phase.id);
    this.phase = null;
  }

  /** Runs the phase timer's callback immediately (host "advance"). Returns false if none is running. */
  firePhase(): boolean {
    if (!this.phase) return false;
    const t = this.tasks.get(this.phase.id);
    this.cancel(this.phase.id);
    if (t) {
      try {
        t.fn();
      } catch (e) {
        this.onError(e);
      }
    }
    return !!t;
  }

  extendPhase(ms: number) {
    if (!this.phase) return;
    const t = this.tasks.get(this.phase.id);
    if (!t) return;
    this.phase.total += ms;
    if (this.paused) t.remaining += ms;
    else {
      if (t.handle) clearTimeout(t.handle);
      t.due += ms;
      this.arm(t);
    }
  }

  /** Moves the current phase's end to `ms` from now (never later than it already was). */
  retimePhase(ms: number) {
    if (!this.phase) return;
    const t = this.tasks.get(this.phase.id);
    if (!t) return;
    const { grace } = this.phase, left = (this.paused ? t.remaining : t.due - Date.now()) - grace;
    if (ms >= left) return;
    this.phase.total -= left - ms;
    if (this.paused) t.remaining = ms + grace;
    else {
      if (t.handle) clearTimeout(t.handle);
      t.due = Date.now() + ms + grace;
      this.arm(t);
    }
  }

  pause() {
    if (this.paused) return;
    this.paused = true;
    const now = Date.now();
    for (const t of this.tasks.values()) {
      if (t.handle) clearTimeout(t.handle);
      t.handle = null;
      t.remaining = Math.max(0, t.due - now);
    }
  }

  resume() {
    if (!this.paused) return;
    this.paused = false;
    const now = Date.now();
    for (const t of this.tasks.values()) {
      t.due = now + t.remaining;
      this.arm(t);
    }
  }

  phaseView() {
    if (!this.phase) return null;
    const t = this.tasks.get(this.phase.id);
    if (!t) return null;
    const left = Math.max(0, t.remaining - this.phase.grace);
    return { endsAt: this.paused ? Date.now() + left : t.due - this.phase.grace, total: this.phase.total, remaining: this.paused ? left : null, label: this.phase.label, fixed: this.phase.fixed };
  }

  /** Tests only: runs every pending non-phase task now, in due order (repeats for tasks they schedule). */
  runPending(maxRounds = 20) {
    for (let r = 0; r < maxRounds; r++) {
      const due = [...this.tasks.values()].filter((t) => t.id !== this.phase?.id).sort((a, b) => a.due - b.due);
      if (!due.length) return;
      for (const t of due) {
        if (!this.tasks.has(t.id)) continue;
        this.cancel(t.id);
        try {
          t.fn();
        } catch (e) {
          this.onError(e);
        }
      }
    }
  }

  clearAll() {
    for (const t of this.tasks.values()) if (t.handle) clearTimeout(t.handle);
    this.tasks.clear();
    this.phase = null;
  }
}
