import { Motion, type Goal, type MoonlingState } from "./motion"
import { painter, paintFlat, REACH } from "./painter"
import { clamp01 } from "./phase"
import { worlds, type Palette, type WorldName } from "./worlds"

export interface MoonlingOptions {
  /** What the moon is made of. */
  world?: WorldName
  /** What it shows. Defaults to "progress" when `progress` is set, else "idle". */
  state?: MoonlingState
  /** 0 to 1. This share of the disc is lit. */
  progress?: number | null
  /** 0 to 1, the loudness while listening. Pass a function to have it read on
   *  every frame. */
  level?: number | (() => number)
  /** Diameter of the moon in CSS pixels. The glow falls outside of it. */
  size?: number
  /** 1 is normal and 0 stops the turning. */
  speed?: number
  paused?: boolean
  /** Replaces some or all colours of the world. */
  colors?: Partial<Palette>
  /** The ring around the moon in the error state. */
  errorColor?: string
  /** Draws the flat version that browsers without a GPU get. */
  flat?: boolean
}

export interface MoonlingHandle {
  /** Changes the given options and keeps the others. */
  set(options: MoonlingOptions): void
  destroy(): void
}

const FRAME_MS = 1000 / 61

class Moon {
  readonly canvas = document.createElement("canvas")
  private context = this.canvas.getContext("2d")
  private motion: Motion
  visible = true

  constructor(public options: MoonlingOptions) {
    this.canvas.setAttribute("aria-hidden", "true")
    this.motion = new Motion(this.goal())
    this.resize()
  }

  goal(): Goal {
    const { state, progress, level, speed } = this.options
    return {
      state: state ?? (progress == null ? "idle" : "progress"),
      progress: clamp01(progress ?? 0),
      level: typeof level === "function" ? level() : (level ?? 0),
      speed: Math.max(0, speed ?? 1),
    }
  }

  resize() {
    const box = Math.max(1, this.options.size ?? 48) * REACH
    const side = Math.max(
      2,
      Math.round(box * Math.min(window.devicePixelRatio || 1, 2))
    )
    if (this.canvas.width !== side)
      this.canvas.width = this.canvas.height = side
    this.canvas.style.cssText = `position:absolute;left:50%;top:50%;width:${box}px;height:${box}px;max-width:none;transform:translate(-50%,-50%);pointer-events:none`
  }

  paint(dt: number, still: boolean) {
    if (!this.context) return
    const {
      world = "chalk",
      colors,
      errorColor = "#ff4d3d",
      flat,
    } = this.options
    const goal = this.goal()
    const pose = still ? this.motion.settle(goal) : this.motion.step(goal, dt)
    const scene = {
      ...pose,
      world,
      palette: { ...worlds[world].palette, ...colors },
      alert: errorColor,
      side: this.canvas.width,
    }
    if (flat || !painter().paint(this.context, scene))
      paintFlat(this.context, scene)
  }
}

// One loop draws every moon on the page, and stops when none can be seen.
const moons = new Set<Moon>()
let frame = 0
let last = 0
let watcher: IntersectionObserver | null = null
let calm: MediaQueryList | null = null

function tick(now: number) {
  frame = 0
  if (now - last >= FRAME_MS) {
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    for (const moon of moons) {
      if (moon.visible && !moon.options.paused) moon.paint(dt, false)
    }
  }
  wake()
}

function wake() {
  if (frame || calm?.matches || document.hidden) return
  for (const moon of moons) {
    if (moon.visible && !moon.options.paused) {
      frame = requestAnimationFrame(tick)
      return
    }
  }
}

function repaint() {
  for (const moon of moons) {
    moon.resize()
    moon.paint(0, !!calm?.matches)
  }
  wake()
}

function start() {
  if (watcher) return
  watcher = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        for (const moon of moons)
          if (moon.canvas === target) moon.visible = isIntersecting
      }
      wake()
    },
    { rootMargin: "64px" }
  )
  calm = window.matchMedia("(prefers-reduced-motion: reduce)")
  calm.addEventListener("change", repaint)
  document.addEventListener("visibilitychange", wake)
  window.addEventListener("resize", repaint)
}

function stop() {
  cancelAnimationFrame(frame)
  frame = 0
  watcher?.disconnect()
  watcher = null
  calm?.removeEventListener("change", repaint)
  document.removeEventListener("visibilitychange", wake)
  window.removeEventListener("resize", repaint)
}

/** Puts a moon in the middle of an element. */
export function createMoonling(
  element: HTMLElement,
  options: MoonlingOptions = {}
): MoonlingHandle {
  start()
  const moon = new Moon(options)
  if (getComputedStyle(element).position === "static")
    element.style.position = "relative"
  element.append(moon.canvas)
  moons.add(moon)
  watcher?.observe(moon.canvas)
  moon.paint(0, !!calm?.matches)
  wake()

  return {
    set(next) {
      moon.options = { ...moon.options, ...next }
      moon.resize()
      const still = !!calm?.matches || !!moon.options.paused
      if (still || !frame) moon.paint(0, still)
      wake()
    },
    destroy() {
      watcher?.unobserve(moon.canvas)
      moons.delete(moon)
      moon.canvas.remove()
      if (moons.size === 0) stop()
    },
  }
}
