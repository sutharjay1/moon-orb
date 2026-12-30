export const TAU = Math.PI * 2

export const clamp01 = (value: number) =>
  Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0

/**
 * The angle between the light and the viewer that lights this share of the
 * disc. 0 is a full moon and π a new one.
 *
 * The edge of the light on a sphere is a half circle seen at an angle, so it
 * draws as half an ellipse. That makes the lit share exactly (1 + cos a) / 2,
 * and this is its inverse.
 */
export const phaseAngle = (lit: number) => Math.acos(2 * clamp01(lit) - 1)

/** The share of the disc that is lit at an angle. */
export const litShare = (angle: number) => (1 + Math.cos(angle)) / 2

/** The same angle, moved by full turns to be as close to `from` as it can. */
export const nearestTurn = (angle: number, from: number) =>
  angle + TAU * Math.round((from - angle) / TAU)
