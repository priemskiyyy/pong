import { spawn } from "node:child_process";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";
import { countLeft } from "src/runs/countLeft";
import { createProvider } from "src/runs/createProvider";
import { createApp } from "src/runs/load/createApp";
import { print } from "src/runs/print";
import { random } from "src/runs/random";
import { runInTransaction } from "src/runs/runInTransaction";
import { sleep } from "src/runs/sleep";

// How long does a code wait while 50,000 newsletters are in front of it?

const NEWSLETTERS = 50_000;
const CODES = 300;
const SERVERS = 4;
const PROVIDER_NEEDS = 40;
const LIMIT = 500;
const SERVER = fileURLToPath(new URL("server.mjs", import.meta.url));

const pool = new Pool({ max: 4 });
const { store, notify } = createApp({ pool, url: "", rate: null });
const { issue, code } = notify.load;
const arrived = new Map<string, number>();
let requests = 0;

const provider = await createProvider(async ({ body }) => {
  const [what, name = ""] = body.split(" ");

  requests += 1;

  if (what === "code") {
    arrived.set(name, performance.now());
  }

  await sleep(PROVIDER_NEEDS);

  return 200;
});

await store.migrate();

const everybody = Array.from({ length: NEWSLETTERS }, (_, index) => ({
  id: `p${index}`,
}));

// Everybody said yes.
await pool.query(
  `insert into pong.preference (person, name, channel, wanted)
  select 'user:"p' || n || '"', 'load.issue', 'email', true
  from generate_series(0, $1::int - 1) as n`,
  [NEWSLETTERS],
);

const queueing = performance.now();

await issue.broadcast(
  { issue: "42" },
  {
    max: NEWSLETTERS,
    audience: async (after) => {
      const start = after === null ? 0 : everybody.indexOf(after) + 1;

      return everybody.slice(start, start + 1_000);
    },
  },
);

print(
  `queued ${NEWSLETTERS} in ${Math.round(performance.now() - queueing)} ms`,
);

/** One code, from the moment somebody asks for it until the provider has it. */
const measure = async (name: string) => {
  const asked = performance.now();

  await runInTransaction(pool, async (tx) => {
    await code({ to: { id: `c${name}` }, code: name }, { tx });
  });

  while (!arrived.has(name)) {
    await sleep(2);
  }

  return (arrived.get(name) ?? Infinity) - asked;
};

const runRound = async (rate: number | null) => {
  const servers = Array.from({ length: SERVERS }, () =>
    spawn(process.execPath, [SERVER], {
      env: {
        ...process.env,
        PONG_PROVIDER: provider.url,
        ...(rate === null ? {} : { PONG_RATE: `${rate}` }),
      },
      stdio: ["ignore", "inherit", "inherit"],
    }),
  );

  await sleep(2_000);

  const before = { requests, now: performance.now() };
  const waits: number[] = [];

  for (let index = 0; index < CODES; index += 1) {
    waits.push(await measure(`${rate ?? "all"}-${index}`));
    await sleep(random(50));
  }

  const seconds = (performance.now() - before.now) / 1000;

  for (const server of servers) {
    server.kill("SIGKILL");
  }

  waits.sort((first, second) => first - second);

  const at = (share: number) =>
    Math.round(waits[Math.ceil(waits.length * share) - 1] ?? Infinity);

  print(
    JSON.stringify(
      {
        rate: rate ?? "none",
        "emails a second": Math.round((requests - before.requests) / seconds),
        "still waiting": await countLeft(pool),
        "median ms": at(0.5),
        "99 of 100 within ms": at(0.99),
        "slowest ms": at(1),
      },
      null,
      2,
    ),
  );

  return at(0.99) <= LIMIT;
};

// The slow one first, so that all of them still wait.
const answers = [await runRound(10), await runRound(null)];

provider.close();
await pool.end();

if (answers.includes(false)) {
  console.error(`FAILED: a code has to leave within ${LIMIT} ms`);
  process.exit(1);
}

print("ok");
