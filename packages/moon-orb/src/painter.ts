import { rgb } from "./color"
import { fragment, UNIFORMS, VERTEX } from "./glsl"
import type { Pose } from "./motion"
import { worlds, type Palette, type WorldName } from "./worlds"

/** Half the canvas in moon radii. The space outside the moon is for its glow. */
export const REACH = 1.5

export interface Scene extends Pose {
  world: WorldName
  palette: Palette
  alert: string
  /** Side of the square canvas in device pixels. */
  side: number
}

type Program = {
  program: WebGLProgram
  at: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>
}

/** One WebGL context for the whole page. Browsers drop the oldest context after
 *  about sixteen, so every moon is drawn here and copied to its own canvas. */
class Painter {
  private canvas = document.createElement("canvas")
  private gl: WebGL2RenderingContext | null
  private programs = new Map<WorldName, Program | null>()

  constructor() {
    this.canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault()
      this.gl = null
      this.programs.clear()
    })
    this.canvas.addEventListener("webglcontextrestored", () => {
      this.gl = this.open()
    })
    this.gl = this.open()
  }

  private open() {
    return this.canvas.getContext("webgl2", {
      antialias: false,
      depth: false,
      stencil: false,
      // Without a GPU the flat moon below is faster and looks right.
      failIfMajorPerformanceCaveat: true,
    })
  }

  private load(gl: WebGL2RenderingContext, world: WorldName): Program | null {
    const known = this.programs.get(world)
    if (known !== undefined) return known
    const program = gl.createProgram()
    const sources = [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, fragment(worlds[world].glsl)],
    ] as const
    for (const [type, source] of sources) {
      const shader = gl.createShader(type)
      if (!shader) return null
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    let loaded: Program | null = null
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const at = {} as Program["at"]
      for (const name of UNIFORMS)
        at[name] = gl.getUniformLocation(program, name)
      loaded = { program, at }
    } else if (!gl.isContextLost()) {
      const [, shader] = gl.getAttachedShaders(program) ?? []
      console.error(
        `Moon Orb could not draw "${world}".`,
        gl.getProgramInfoLog(program),
        shader && gl.getShaderInfoLog(shader)
      )
    }
    this.programs.set(world, loaded)
    return loaded
  }

  /** Draws one moon. Returns false when there is no GPU to draw it with. */
  paint(target: CanvasRenderingContext2D, scene: Scene): boolean {
    const { gl, canvas } = this
    if (!gl) return false
    const loaded = this.load(gl, scene.world)
    if (!loaded) return false
    const { side } = scene
    // A new canvas is 300 by 150, so look at the shorter side.
    if (canvas.height < side) canvas.width = canvas.height = side

    const { program, at } = loaded
    const diameter = side / REACH
    gl.viewport(0, 0, side, side)
    gl.useProgram(program)
    gl.uniform1f(at.u_size, side)
    gl.uniform1f(at.u_reach, REACH)
    gl.uniform1f(at.u_px, 2 / diameter)
    gl.uniform1f(at.u_angle, scene.angle)
    gl.uniform1f(at.u_spin, scene.spin)
    gl.uniform1f(at.u_time, scene.time)
    gl.uniform1f(at.u_level, scene.level)
    gl.uniform1f(at.u_eclipse, scene.eclipse)
    gl.uniform1f(at.u_ring, scene.ring)
    gl.uniform1f(at.u_softness, worlds[scene.world].softness)
    // Small moons cannot show fine detail, so they do not pay for it.
    gl.uniform1i(
      at.u_octaves,
      diameter < 40 ? 1 : diameter < 110 ? 2 : diameter < 260 ? 4 : 5
    )
    gl.uniform3fv(at.u_low, rgb(scene.palette.low))
    gl.uniform3fv(at.u_high, rgb(scene.palette.high))
    gl.uniform3fv(at.u_glow, rgb(scene.palette.glow))
    gl.uniform3fv(at.u_night, rgb(scene.palette.night))
    gl.uniform3fv(at.u_alert, rgb(scene.alert))
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    // WebGL counts rows from the bottom and the 2D canvas from the top.
    target.clearRect(0, 0, side, side)
    target.drawImage(
      canvas,
      0,
      canvas.height - side,
      side,
      side,
      0,
      0,
      side,
      side
    )
    return true
  }
}

/** The same phase in two flat colours, for browsers without a GPU. */
export function paintFlat(target: CanvasRenderingContext2D, scene: Scene) {
  const { side, angle, palette } = scene
  const radius = side / REACH / 2
  target.clearRect(0, 0, side, side)
  target.save()
  target.translate(side / 2, side / 2)
  target.rotate(-0.4)
  target.fillStyle = palette.night
  target.beginPath()
  target.arc(0, 0, radius, 0, Math.PI * 2)
  target.fill()
  if (scene.eclipse > 0.5) {
    target.strokeStyle = scene.alert
    target.lineWidth = Math.max(1, radius * 0.14)
    target.beginPath()
    target.arc(0, 0, radius - target.lineWidth / 2, 0, Math.PI * 2)
    target.stroke()
  } else {
    if (Math.sin(angle) < 0) target.scale(-1, 1)
    const bulge = Math.cos(angle)
    target.fillStyle = palette.high
    target.beginPath()
    target.arc(0, 0, radius, -Math.PI / 2, Math.PI / 2)
    target.ellipse(
      0,
      0,
      Math.abs(bulge) * radius,
      radius,
      0,
      Math.PI / 2,
      -Math.PI / 2,
      bulge < 0
    )
    target.fill()
  }
  target.restore()
}

let shared: Painter | null = null

export const painter = () => (shared ??= new Painter())
