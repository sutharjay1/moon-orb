# Moon Orb

Loading orbs for the web that fill like a moon. The lit share of the disc is the progress: 40% done is 40% lit.
There is a React component and a plain JavaScript version, and neither needs another package.

**[moon-orb.pages.dev](https://moon-orb.pages.dev)**

![Six moons side by side: chalk, tide, ember, gale, frost and etch, each with more of its disc in the light](docs/worlds.jpg)

## Install

In a project set up for [shadcn](https://ui.shadcn.com), this copies the source into `components/moon-orb`:

```bash
npx shadcn@latest add https://moon-orb.pages.dev/r/moon-orb.json
```

## Use it

```tsx
import { MoonOrb } from "@/components/moon-orb/react"

<MoonOrb progress={0.4} label="Uploading photos" />
<MoonOrb state="thinking" world="tide" size={16} />
<MoonOrb state="listening" level={() => mic.volume} />
```

Without React:

```js
import { createMoonOrb } from "@/components/moon-orb"

const moon = createMoonOrb(element, { world: "ember", progress: 0.4 })
moon.set({ state: "done" })
moon.destroy()
```

## States

| State       | What the moon does                                        |
| ----------- | --------------------------------------------------------- |
| `idle`      | Turns slowly, about three quarters lit                    |
| `thinking`  | The light goes round, for work without a known end        |
| `listening` | The glow and the edge follow `level`                      |
| `progress`  | Fills to `progress`. The default when `progress` is set   |
| `done`      | Becomes full and sends out one ring                       |
| `error`     | A second disc slides in front, with a red ring around it  |

The glow is half a radius wide on each side. If a large moon sits near the edge of the window, put
`overflow-x: clip` on its parent so the glow does not add a scrollbar.

A change of state starts from where the moon is, so it never jumps.

## Options

| Option       | Default   | What it does                                                           |
| ------------ | --------- | ---------------------------------------------------------------------- |
| `world`      | `"chalk"` | `chalk`, `tide`, `ember`, `gale`, `frost` or `etch`                    |
| `state`      | `"idle"`  | One of the states above                                                |
| `progress`   |           | 0 to 1. This share of the disc is lit                                  |
| `level`      | `0`       | Loudness from 0 to 1, or a function that is read on every frame        |
| `size`       | `48`      | Diameter in CSS pixels. The glow falls outside and takes no space      |
| `speed`      | `1`       | How fast it turns                                                      |
| `paused`     | `false`   | Holds the current frame                                                |
| `colors`     |           | Replaces any of `low`, `high`, `glow` and `night` with a CSS colour    |
| `errorColor` | `#ff4d3d` | The ring in the `error` state                                          |
| `flat`       | `false`   | Draws the version that browsers without a GPU get                      |
| `label`      |           | React only. What a screen reader says                                  |

## How it works

- **Phase.** The edge of the light on a sphere looks like half an ellipse, so the lit share of the disc is
  `(1 + cos a) / 2` for an angle `a` between the light and the viewer. `phase.ts` turns that around, and a test
  checks it by counting points on a disc. Craters and soft edges can move the drawn share by a point or two.
- **Drawing.** All moons on a page share one WebGL2 context and one animation loop. The loop skips moons that are
  out of view and stops when the tab is hidden. Small moons leave out the fine detail.
- **No GPU.** The same phase is drawn in two flat colours on a 2D canvas.
- **Accessibility.** With `progress` the React component is a `progressbar`. With only a `label` it is an image, and
  with neither it is hidden from screen readers. Visitors who ask for less motion get a still moon that updates
  when its options change.

## Work on it

```bash
git clone https://github.com/sutharjay1/moon-orb.git
cd moon-orb
npm install
npm run dev
```

| Command             | What it does                                                       |
| ------------------- | ------------------------------------------------------------------ |
| `npm test`          | Tests the phase and the movement                                   |
| `npm run build:lib` | Builds the package into `packages/moon-orb/dist`                   |
| `npm run build`     | Builds the install file and the site into `out/`                   |
| `npm run deploy`    | Builds and uploads the site to the Cloudflare Pages project `moon-orb` |

The library is in `packages/moon-orb/src`, and the page is `components/landing.tsx`. To add a world, add an entry
to `worlds.ts` with four colours and two GLSL functions, `relief` and `surface`. The site picks it up by itself.

The live site counts visits and copied commands with Kobbe. The library sends nothing.

Found a bug or drew a new world? [Open an issue](https://github.com/sutharjay1/moon-orb/issues) or a pull request.

## Credits

Made by [Jay Suthar](https://x.com/sutharjay0). The site uses
[Fluid Functionalism](https://www.fluidfunctionalism.com) components and [Keyline icons](https://keylineicons.com),
both under the MIT licence.

## Licence

[MIT](LICENSE). The components copied into the site have their own notice in
[THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md).
