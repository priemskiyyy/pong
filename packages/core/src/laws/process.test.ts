import { open, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createIo } from "src/cli/createIo";
import { createFolder } from "src/laws/process.fixture";
import { afterEach, expect, test } from "vitest";

const closing: (() => Promise<void>)[] = [];

afterEach(async () => {
  await Promise.all(closing.splice(0).map((close) => close()));
});

const start = async (first = "", runtime: "node" | "bun" = "node") => {
  const folder = await createFolder(first, runtime);

  closing.push(folder.remove);

  return folder;
};

test.each<"node" | "bun">(["node", "bun"])(
  "an app that talks while it starts does not end up in the answer: %s",
  async (runtime) => {
    const { run } = await start(
      `console.log("3 variables from .env");\nconsole.table(["a table"]);\nprocess.stdout.write("ready\\n");`,
      runtime,
    );

    const { end, out, err } = await run(["check", "--json"]);

    expect(end).toBe(1);
    expect(JSON.parse(out)).toMatchObject({ status: "old" });
    expect(err).toMatch(/^3 variables from \.env\n[^]*a table[^]*\nready\n$/);
  },
  20_000,
);

test.each([
  {
    app: "ends the process, and says that all is fine",
    first: "process.exit(0);",
  },
  {
    app: "waits for something that never comes",
    first: "await new Promise(() => {});",
  },
  {
    app: "has an error that nobody handles",
    first: `Promise.reject(new Error("connect ECONNREFUSED"));\nawait new Promise((resolve) => setTimeout(resolve, 5_000));`,
  },
])(
  "nobody was asked and nobody has answered, so a pipeline must not go on: the app $app",
  async ({ first }) => {
    const { run } = await start(first);
    const { end, out, err } = await run(["check"]);

    expect(end).toBe(2);
    expect(out).toBe("");
    expect(err).toContain("The app ended before pong check was done");
  },
  20_000,
);

test("whoever reads only the first line of an answer breaks nothing", async () => {
  const { run } = await start();
  const answer = await run(["preview", "--json"], { isDeaf: true });

  expect(answer).toEqual({ end: 0, out: "", err: "" });
}, 20_000);

test("whoever reads a file while it is written gets all of the old one, and never half of it", async () => {
  const folder = await start();
  const file = path.join(folder.path, "pong.lock.json");

  await writeFile(file, "what was there");

  const reader = await open(file);

  closing.push(() => reader.close());
  await createIo({ folder: folder.path, write: () => true }).write(
    "pong.lock.json",
    "new",
  );

  expect(await reader.readFile("utf8")).toBe("what was there");
  expect(await readFile(file, "utf8")).toBe("new");
});
