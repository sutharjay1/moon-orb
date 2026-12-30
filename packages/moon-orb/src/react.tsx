"use client"

import { useEffect, useRef, type ComponentProps } from "react"
import {
  createMoonling,
  type MoonlingHandle,
  type MoonlingOptions,
} from "./moonling"
import { clamp01 } from "./phase"

export interface MoonlingProps
  extends MoonlingOptions, Omit<ComponentProps<"span">, "children" | "ref"> {
  /** Says what is loading. Without it a moon that shows no progress is hidden
   *  from screen readers, so put the words next to it. */
  label?: string
}

export function Moonling({
  world,
  state,
  progress,
  level,
  size = 48,
  speed,
  paused,
  colors,
  errorColor,
  flat,
  label,
  style,
  ...rest
}: MoonlingProps) {
  const host = useRef<HTMLSpanElement>(null)
  const moon = useRef<MoonlingHandle | null>(null)
  const { low, high, glow, night } = colors ?? {}

  useEffect(() => {
    const options: MoonlingOptions = {
      world,
      state,
      progress,
      level,
      size,
      speed,
      paused,
      errorColor,
      flat,
      colors: Object.fromEntries(
        Object.entries({ low, high, glow, night }).filter(([, value]) => value)
      ),
    }
    if (moon.current) moon.current.set(options)
    else if (host.current) moon.current = createMoonling(host.current, options)
  }, [
    world,
    state,
    progress,
    level,
    size,
    speed,
    paused,
    errorColor,
    flat,
    low,
    high,
    glow,
    night,
  ])

  useEffect(
    () => () => {
      moon.current?.destroy()
      moon.current = null
    },
    []
  )

  const measured =
    progress != null && (state === undefined || state === "progress")
  const role = measured
    ? {
        role: "progressbar",
        "aria-label": label ?? "Loading",
        "aria-valuemin": 0,
        "aria-valuemax": 100,
        // Rounded down, so 100 is only said when it is true.
        "aria-valuenow": Math.floor(clamp01(progress) * 100),
      }
    : label
      ? { role: "img", "aria-label": label }
      : { "aria-hidden": true }

  return (
    <span
      {...role}
      {...rest}
      ref={host}
      style={{
        position: "relative",
        display: "inline-block",
        flexShrink: 0,
        width: size,
        height: size,
        verticalAlign: "middle",
        ...style,
      }}
    />
  )
}
