export type Rgb = readonly [number, number, number]

const cache = new Map<string, Rgb>()
let probe: CanvasRenderingContext2D | null = null

/** Any CSS colour as numbers from 0 to 1. The canvas does the parsing. */
export function rgb(color: string): Rgb {
  const known = cache.get(color)
  if (known) return known
  if (!probe) {
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = 1
    probe = canvas.getContext("2d", { willReadFrequently: true })
  }
  if (!probe) return [0.5, 0.5, 0.5]
  probe.clearRect(0, 0, 1, 1)
  probe.fillStyle = "#808080"
  probe.fillStyle = color
  probe.fillRect(0, 0, 1, 1)
  const [r, g, b] = probe.getImageData(0, 0, 1, 1).data
  const value: Rgb = [r / 255, g / 255, b / 255]
  if (cache.size > 256) cache.clear()
  cache.set(color, value)
  return value
}
