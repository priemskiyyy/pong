import { defineConfig } from "tsdown";

export default defineConfig({
  entry: [
    "src/index.ts",
    "src/testing.ts",
    "src/development.ts",
    "src/effect.ts",
    "src/cli.ts",
  ],
  format: ["esm"],
  target: "es2022",
  platform: "neutral",
  dts: true,
  unbundle: true,
  clean: true,
  sourcemap: true,
  // Any other package that gets in would be a mistake, and fails the build.
  deps: { onlyBundle: ["@priemskiyyy/noon"] },
  // Its license has to go along with every copy.
  copy: [{ from: "node_modules/@priemskiyyy/noon/LICENSE", to: "dist/noon" }],
  outputOptions: {
    // Without this its files would lie under a path of pnpm with the version in it.
    entryFileNames: ({ name }) =>
      `${name.replace(/^node_modules\/.*\/noon\/dist\//, "noon/")}.js`,
  },
});
