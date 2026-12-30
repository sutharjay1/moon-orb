import { clamp01, nearestTurn, phaseAngle } from "./phase"

export type MoonlingState =
  "idle" | "thinking" | "listening" | "progress" | "done" | "error"

/** Everything one frame needs to know. */
export interface Pose {
  angle: number
  spin: number
  time: number
  level: number
  eclipse: number
  /** 0 when there is no ring, then up to 1 as it leaves. */
  ring: number
}

export interface Goal {
  state: MoonlingState
  progress: number
  level: number
  speed: number
}

const RING_SECONDS = 0.9
const REST: Partial<Record<MoonlingState, number>> = {
  idle: 0.72,
  thinking: 0.5,
  listening: 0.62,
  done: 1,
  error: 1,
}

/** Moves a value to its goal without passing it, and keeps its speed when the
 *  goal changes halfway. */
class Spring {
  velocity = 0
  constructor(
    public value: number,
    private stiffness: number
  ) {}
  step(goal: number, dt: number) {
    const w = this.stiffness
    const offset = this.value - goal
    const push = (this.velocity + w * offset) * dt
    const decay = Math.exp(-w * dt)
    this.velocity = (this.velocity - w * push) * decay
    this.value = goal + (offset + push) * decay
  }
  jump(goal: number) {
    this.value = goal
    this.velocity = 0
  }
}

export class Motion {
  private angle: Spring
  private level = new Spring(0, 14)
  private eclipse = new Spring(0, 7)
  private ringTime = -1
  private spin = 0.6
  private time = 0
  private state: MoonlingState

  constructor(goal: Goal) {
    this.state = goal.state
    this.angle = new Spring(this.rest(goal), 9)
    this.eclipse.jump(goal.state === "error" ? 1 : 0)
  }

  private rest(goal: Goal) {
    return phaseAngle(
      goal.state === "progress" ? goal.progress : (REST[goal.state] ?? 1)
    )
  }

  step(goal: Goal, dt: number): Pose {
    if (goal.state !== this.state) {
      if (goal.state === "done") this.ringTime = 0
      this.state = goal.state
    }
    const moving = dt * goal.speed
    this.time += moving
    this.spin += moving * 0.22

    const angle = this.angle
    if (goal.state === "thinking") {
      // The light goes round, and hurries through the dark part of its turn.
      const dark = (1 - Math.cos(angle.value)) / 2
      const pace = -(1.7 + 2.3 * dark) * goal.speed
      angle.velocity += (pace - angle.velocity) * (1 - Math.exp(-6 * dt))
      angle.value += angle.velocity * dt
    } else {
      const sway = goal.state === "idle" ? Math.sin(this.time * 0.7) * 0.14 : 0
      angle.step(nearestTurn(this.rest(goal), angle.value) + sway, dt)
    }

    const listening = goal.state === "listening"
    this.level.step(listening ? clamp01(goal.level) : 0, dt)
    this.eclipse.step(goal.state === "error" ? 1 : 0, dt)
    if (this.ringTime >= 0) this.ringTime += dt
    if (this.ringTime > RING_SECONDS || goal.state !== "done")
      this.ringTime = -1
    return this.pose()
  }

  /** The end of every movement at once, for people who ask for less motion. */
  settle(goal: Goal): Pose {
    this.state = goal.state
    this.angle.jump(this.rest(goal))
    this.level.jump(0)
    this.eclipse.jump(goal.state === "error" ? 1 : 0)
    this.ringTime = -1
    return this.pose()
  }

  private pose(): Pose {
    const t = Math.max(0, this.ringTime) / RING_SECONDS
    return {
      angle: this.angle.value,
      spin: this.spin,
      time: this.time,
      level: Math.max(0, this.level.value),
      eclipse: clamp01(this.eclipse.value),
      ring: 1 - Math.pow(1 - Math.min(t, 1), 3),
    }
  }
}
