import { defineConfig } from "tsup"

export default defineConfig({
  entry: ["src/index.ts", "src/react.tsx"],
  format: "esm",
  dts: true,
  clean: true,
  minify: true,
  external: ["react"],
})
