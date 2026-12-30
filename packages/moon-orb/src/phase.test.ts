import { describe, expect, it } from "vitest"
import { Motion, type Goal } from "./motion"
import { litShare, nearestTurn, phaseAngle, TAU } from "./phase"

/** Counts lit points on a disc, without the formula under test. */
function countLit(angle: number, steps = 700) {
  const [lx, lz] = [Math.sin(angle), Math.cos(angle)]
  let lit = 0
  let all = 0
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < steps; j++) {
      const x = ((i + 0.5) / steps) * 2 - 1
      const y = ((j + 0.5) / steps) * 2 - 1
      const rest = 1 - x * x - y * y
      if (rest < 0) continue
      all++
      if (x * lx + Math.sqrt(rest) * lz > 0) lit++
    }
  }
  return lit / all
}

const goal = (change: Partial<Goal>): Goal => ({
  state: "progress",
  progress: 0,
  level: 0,
  speed: 1,
  ...change,
})

function run(motion: Motion, to: Goal, seconds: number) {
  let pose = motion.step(to, 0)
  for (let t = 0; t < seconds; t += 1 / 60) pose = motion.step(to, 1 / 60)
  return pose
}

describe("phase", () => {
  it.each([0, 0.1, 0.25, 0.4, 0.5, 0.75, 0.9, 1])(
    "lights %f of the disc",
    (share) => {
      expect(countLit(phaseAngle(share))).toBeCloseTo(share, 2)
      expect(litShare(phaseAngle(share))).toBeCloseTo(share, 10)
    }
  )

  it("keeps values outside 0 to 1 on the moon", () => {
    expect(phaseAngle(-1)).toBeCloseTo(Math.PI)
    expect(phaseAngle(7)).toBe(0)
    expect(phaseAngle(NaN)).toBeCloseTo(Math.PI)
  })

  it("takes the short way round", () => {
    expect(nearestTurn(0, -6)).toBeCloseTo(-TAU)
    expect(nearestTurn(1, 0.5)).toBe(1)
  })
})

describe("motion", () => {
  it("starts on the given progress", () => {
    const to = goal({ progress: 0.4 })
    expect(litShare(new Motion(to).step(to, 0).angle)).toBeCloseTo(0.4)
  })

  it("never shows more than the progress it was given", () => {
    const motion = new Motion(goal({ progress: 0.1 }))
    const to = goal({ progress: 0.6 })
    let before = 0
    for (let i = 0; i < 180; i++) {
      const lit = litShare(motion.step(to, 1 / 60).angle)
      expect(lit).toBeLessThanOrEqual(0.6 + 1e-9)
      expect(lit).toBeGreaterThanOrEqual(before - 1e-9)
      before = lit
    }
    expect(before).toBeCloseTo(0.6, 3)
  })

  it("goes through every phase while thinking, then lands on the progress", () => {
    const motion = new Motion(goal({ state: "thinking" }))
    const seen = Array.from({ length: 300 }, () =>
      litShare(motion.step(goal({ state: "thinking" }), 1 / 60).angle)
    )
    expect(Math.max(...seen)).toBeGreaterThan(0.99)
    expect(Math.min(...seen)).toBeLessThan(0.01)
    const pose = run(motion, goal({ progress: 0.3 }), 3)
    expect(litShare(pose.angle)).toBeCloseTo(0.3, 3)
    expect(Math.sin(pose.angle)).toBeGreaterThan(0)
  })

  it("sends one ring when done and covers the moon on an error", () => {
    const motion = new Motion(goal({ progress: 0.9 }))
    expect(run(motion, goal({ state: "done" }), 0.3).ring).toBeGreaterThan(0)
    expect(run(motion, goal({ state: "done" }), 2).ring).toBe(0)
    expect(run(motion, goal({ state: "error" }), 2).eclipse).toBeGreaterThan(
      0.99
    )
  })
})
