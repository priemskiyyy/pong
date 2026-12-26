import { Pool } from "pg";
import { countHalves } from "src/runs/countHalves";
import { countLeft } from "src/runs/countLeft";
import { createApp } from "src/runs/crash/createApp";
import { Herd } from "src/runs/crash/Herd";
import { judge } from "src/runs/crash/judge";
import { keepForJudge } from "src/runs/crash/keepForJudge";
import { Mailbox } from "src/runs/crash/Mailbox";
import { Tally } from "src/runs/crash/Tally";
import { createProvider } from "src/runs/createProvider";
import { print } from "src/runs/print";
import { random } from "src/runs/random";
import { sleep } from "src/runs/sleep";

// Real processes, a real Postgres and a real HTTP provider. The servers are killed, frozen and cut off from the database while they send.

const { PONG_SECONDS = "60" } = process.env;
const DURATION = Number.parseInt(PONG_SECONDS, 10) * 1000;
const SERVERS = 4;
const SOON = 5_000;
const LONGEST_REST = 120_000;
const NEWS = 30_000;
const LOOK = 2_000;

const pool = new Pool({ max: 4 });

pool.on("error", () => {});
await pool.query(
  "create table thing (id text primary key, name text not null, is_cancelled boolean not null default false)",
);

await createApp({ pool, url: "" }).store.migrate();
await keepForJudge(pool);

const mailbox = new Mailbox();
let isCalm = false;

/** Whatever the provider did with it, now and then nobody hears about one of a batch. */
const loseSome = (answers: number[]) =>
  answers.map((answer) => {
    if (isCalm || random(20) > 0) {
      return answer;
    }

    mailbox.counts.unheard += 1;

    return 500;
  });

const take = (request: Parameters<typeof mailbox.take>[0]) => {
  if (request.channel === "mails") {
    return loseSome(mailbox.takeTogether(request, () => random(20) === 0));
  }

  if (request.channel === "receipts") {
    return mailbox.readReceipts(request.body);
  }

  mailbox.take(request);

  return 200;
};

const provider = await createProvider(async (request) => {
  if (request.channel === "gone") {
    mailbox.counts.dead += 1;

    return 200;
  }

  mailbox.counts.requests += 1;

  const luck = isCalm ? 100 : random(25);

  if (luck === 0) {
    return 429;
  }

  // It says no to a push, and never to anything that has to arrive.
  if (luck === 1 && request.channel === "push") {
    return 422;
  }

  const answers = take(request);

  // Longer than anybody waits for it.
  if (luck === 2) {
    await sleep(600);
  }

  if (luck === 3) {
    return 500;
  }

  return answers;
});

const start = Date.now();

const herd = new Herd(SERVERS, {
  PONG_PROVIDER: provider.url,
  PONG_END: `${start + DURATION}`,
});

let cuts = 0;
let missed = 0;

const cutConnections = async () => {
  while (Date.now() < start + DURATION) {
    await sleep(200 + random(800));

    const { rowCount } = await pool
      .query(
        `
      select pg_terminate_backend(pid) from (
        select pid from pg_stat_activity
        where datname = current_database() and pid <> pg_backend_pid()
        order by random() limit 1
      ) as victim
    `,
      )
      .catch(() => ({ rowCount: 0 }));

    cuts += rowCount ?? 0;
  }
};

const halves = new Tally();

/** Cleaning up and forgetting somebody delete from many tables, and the servers die in the middle of it. */
const lookForHalves = async () => {
  for (const what of Object.keys(await countHalves(pool))) {
    halves.add(what);
  }
};

const keepLooking = async () => {
  while (Date.now() < start + DURATION) {
    await sleep(LOOK);
    await lookForHalves().catch(() => {
      // Its own connection can be cut, too.
      missed += 1;
    });
  }
};

const say = (text: string) => {
  const seconds = Math.round((Date.now() - start) / 1000);

  print(
    `${seconds}s ${text}: ${mailbox.counts.requests} requests, ${herd.counts.kills} kills, ${mailbox.violations.length + herd.violations.length} violations so far`,
  );
};

const disturbing = Promise.all([
  herd.disturb(),
  cutConnections(),
  keepLooking(),
]);

const news = setInterval(() => say("in trouble"), NEWS);

await sleep(DURATION);
clearInterval(news);
herd.calmDown();
await disturbing;
isCalm = true;
say("calm");

/** No wait in this run is longer than a few seconds, so somebody has to look at this. */
const sayWhatIsLeft = async () => {
  const { rows: left } = await pool.query(
    "select now(), * from pong.delivery where state <> 'done' limit 3",
  );

  const { rows: open } = await pool.query(
    "select now(), pid, state, xact_start, wait_event, query from pg_stat_activity where xact_start < now()",
  );

  say(`still waiting: ${JSON.stringify({ left, open }, null, 2)}`);
};

const calm = Date.now();
let isSaid = false;

while ((await countLeft(pool)) > 0 && Date.now() < calm + LONGEST_REST) {
  await sleep(100);

  if (!isSaid && Date.now() > calm + SOON) {
    isSaid = true;
    await sayWhatIsLeft();
  }
}

say(`${await countLeft(pool)} deliveries are left`);

await lookForHalves();

const { violations, outcomes, things, cleaned, forgotten } = await judge(
  pool,
  mailbox,
);

for (const half of halves.list()) {
  violations.add(half);
}

for (const violation of herd.violations) {
  violations.add(violation);
}

herd.end();
provider.close();
await pool.end();

print(outcomes.print());
print(
  JSON.stringify(
    {
      committed: things,
      cleaned,
      forgotten,
      ...mailbox.counts,
      ...herd.counts,
      cuts,
      missed,
      seconds: Math.round((Date.now() - start) / 1000),
    },
    null,
    2,
  ),
);

if (!violations.isEmpty()) {
  console.error(`FAILED\n${violations.print()}`);
  process.exit(1);
}

print("ok");
