import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";
import type { Plugin } from "vitest/config";

// A specifier like `src/utils/Pong` belongs to the package whose `/src/` folder holds the importer.
const sources: Plugin = {
  name: "pong-package-sources",
  enforce: "pre",
  resolveId(specifier, importer) {
    if (!specifier.startsWith("src/") || importer === undefined) {
      return null;
    }

    const boundary = importer.indexOf("/src/");

    if (boundary < 0) {
      return null;
    }

    const base = `${importer.slice(0, boundary)}/${specifier}`;

    for (const extension of [".ts", ".tsx"]) {
      if (existsSync(base + extension)) {
        return base + extension;
      }
    }

    return null;
  },
};

const toPath = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const CORE = toPath("./packages/core/src/");
const FIXTURES = "./packages/adapters/postgres/src/testing";
const STORE = process.env.PONG_STORE ?? "memory";
const IS_ON_POSTGRES = STORE === "postgres";

// The laws were written for memory(). With this, every database in them is one in another store, and not a line of a test changes.
const getStandIns = () => {
  if (STORE === "sqlite") {
    return new Map([
      [
        "src/store/MemoryDatabase",
        toPath("./packages/core/src/sqlite/MemoryDatabase.fixture.ts"),
      ],
    ]);
  }

  if (IS_ON_POSTGRES) {
    return new Map([
      [
        "src/store/MemoryDatabase",
        toPath(`${FIXTURES}/MemoryDatabase.fixture.ts`),
      ],
      [
        "src/laws/standStill.fixture",
        toPath(`${FIXTURES}/standStill.fixture.ts`),
      ],
      [
        "src/testing/runInDatabase",
        toPath(`${FIXTURES}/runInDatabase.fixture.ts`),
      ],
    ]);
  }

  return new Map<string, string>();
};

const standIns = getStandIns();

// SQLite stands on the original. And a plan makes its own small world, which is in memory whatever the store of the app is.
const KEPT = ["sqlite", "engine/planning", "development/preview"];

const onAnotherStore: Plugin = {
  name: "pong-on-another-store",
  enforce: "pre",
  // Vitest keeps what it has compiled. Without this, a run would get the files of a run on another store.
  configureVitest: ({ defineCacheKeyGenerator }) => {
    defineCacheKeyGenerator(() => STORE);
  },
  resolveId(specifier, importer) {
    if (
      importer?.startsWith(CORE) !== true ||
      KEPT.some((folder) => importer.startsWith(`${CORE}${folder}/`))
    ) {
      return null;
    }

    return standIns.get(specifier) ?? null;
  },
};

const getTests = () => {
  if (IS_ON_POSTGRES) {
    return [
      "packages/core/src/laws/**/*.test.{ts,tsx}",
      "packages/adapters/postgres/src/**/*.test.ts",
    ];
  }

  if (STORE === "sqlite") {
    return ["packages/core/src/{laws,sqlite}/**/*.test.{ts,tsx}"];
  }

  // The real providers. Nothing starts this by itself.
  if (STORE === "real") {
    return ["packages/adapters/*/src/runs/real.run.ts"];
  }

  // Without "packages", so that it also works from inside of one.
  return ["**/src/**/*.test.{ts,tsx}"];
};

export default defineConfig({
  plugins: [onAnotherStore, sources],
  // An adapter is tested with the core as it is, and not as it was built the last time.
  resolve: {
    alias: {
      "@priemskiyyy/pong-expo/testing": toPath(
        "./packages/adapters/expo/src/testing/startExpo.fixture.ts",
      ),
      "@priemskiyyy/pong-expo": toPath("./packages/adapters/expo/src/index.ts"),
      "@priemskiyyy/pong/testing": toPath("./packages/core/src/testing.ts"),
      "@priemskiyyy/pong/development": toPath(
        "./packages/core/src/development.ts",
      ),
      "@priemskiyyy/pong/effect": toPath("./packages/core/src/effect.ts"),
      "@priemskiyyy/pong": toPath("./packages/core/src/index.ts"),
    },
  },
  test: {
    globals: false,
    allowOnly: false,
    restoreMocks: true,
    // Some people in the tests live in Berlin. On a computer that does too, nobody would notice whose clock it was.
    env: { TZ: "UTC" },
    include: getTests(),
    // The ones that interrupt a worker before each of its statements ask a real database thousands of times.
    testTimeout: STORE === "memory" ? 5_000 : 60_000,
    // What the scripts build there has a run of its own, and so has what needs a server.
    exclude: [
      ...configDefaults.exclude,
      ".artifacts/**",
      "evals/**",
      ...(IS_ON_POSTGRES ? [] : ["packages/adapters/postgres/**"]),
    ],
  },
});
