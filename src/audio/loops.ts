import type { LoopHandle } from './AudioEngine'

/** The slice of AudioEngine the loop manager needs. */
export interface LoopPlayer {
  playLoop(sound: string, level?: number): LoopHandle | undefined
}

const clamp01 = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0)

/** Tracks running looping sounds by name so they can be driven and stopped together. */
export class LoopManager {
  private readonly loops = new Map<string, LoopHandle>()

  constructor(private readonly player: LoopPlayer) {}

  /** Start a loop (restarting it if already running). */
  startLoop(name: string, level: number): void {
    this.stopLoop(name)
    const h = this.player.playLoop(name, clamp01(level))
    if (h) this.loops.set(name, h)
  }

  setLoopLevel(name: string, level: number): void {
    this.loops.get(name)?.setLevel(clamp01(level))
  }

  stopLoop(name: string): void {
    const h = this.loops.get(name)
    if (!h) return
    this.loops.delete(name)
    try {
      h.stop()
    } catch {
      /* already stopped */
    }
  }

  isRunning(name: string): boolean {
    return this.loops.has(name)
  }

  /** Stop every loop. Call on screen exit and at end of run. */
  stopAll(): void {
    for (const name of [...this.loops.keys()]) this.stopLoop(name)
  }

  stopLoops(): void {
    this.stopAll()
  }
}
