import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = (file: string) => fileURLToPath(new URL(file, import.meta.url));

const APP = `
import { createPreview, development } from "src/development";
import { channel, link, memory, Pong } from "src/index";
import { z } from "${import.meta.resolve("zod")}";

const pong = new Pong({
  store: memory(),
  mode: development(),
  channels: {
    push: channel({
      address: z.string(),
      content: ({ title }) => ({ title }),
      send: async () => ({ status: "submitted" }),
    }),
  },
  people: { user: async () => [] },
  plugins: [],
});

const hello = pong.notification({
  kind: "activity",
  to: "user",
  access: "everyone",
  data: { text: z.string() },
  channels: { push: "now" },
  content: ({ text }) => ({ title: text, text: "", opens: link("https://a.example") }),
});

export const preview = createPreview(pong.serve({ a: { hello } }), {
  people: { user: [{ id: "bob", locale: "en", zone: "UTC", addresses: { push: "bob" } }] },
  examples: { a: { hello: [{ data: { text: "Hi" } }] } },
});
`;

const RUNTIMES: { [Name in "node" | "bun"]: string[] } = {
  node: ["node", "--import", import.meta.resolve("tsx")],
  bun: [here("../../../../node_modules/.bin/bun")],
};

/** A real folder with an app, where the real command runs in a process of its own. `first` is what the app does before anything else. */
export const createFolder = async (
  first: string,
  runtime: "node" | "bun" = "node",
) => {
  const folder = await mkdtemp(path.join(tmpdir(), "pong-process-"));

  await writeFile(path.join(folder, "package.json"), `{ "type": "module" }`);
  // How Bun finds the source of Pong. Node is told where this is.
  await writeFile(
    path.join(folder, "tsconfig.json"),
    JSON.stringify({ extends: here("../../tsconfig.json") }),
  );
  await writeFile(path.join(folder, "app.ts"), APP);
  await writeFile(
    path.join(folder, "pong.config.ts"),
    `${first}\nexport { preview } from "./app.ts";\n`,
  );

  /** With `isDeaf`, whoever asked for the answer goes away before it is there. */
  const run = (given: string[], { isDeaf = false } = {}) =>
    new Promise<{ end: number | null; out: string; err: string }>((resolve) => {
      const [command = "node", ...options] = RUNTIMES[runtime];

      const child = spawn(command, [...options, here("../cli.ts"), ...given], {
        cwd: folder,
        env: {
          ...process.env,
          TSX_TSCONFIG_PATH: here("../../tsconfig.json"),
        },
        stdio: ["ignore", "pipe", "pipe"],
      });

      const said = { out: "", err: "" };

      child.stdout.setEncoding("utf8");
      child.stderr.setEncoding("utf8");
      child.stdout.on("data", (text: string) => {
        said.out += text;
      });
      child.stderr.on("data", (text: string) => {
        said.err += text;
      });

      if (isDeaf) {
        child.stdout.destroy();
      }

      child.on("close", (end) => resolve({ ...said, end }));
    });

  return {
    path: folder,
    run,
    remove: () => rm(folder, { recursive: true }),
  };
};
