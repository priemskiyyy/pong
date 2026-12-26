import { Pool } from "pg";
import { createApp } from "src/runs/crash/createApp";
import { random } from "src/runs/random";
import { runInTransaction } from "src/runs/runInTransaction";
import { sleep } from "src/runs/sleep";

const { PONG_PROVIDER = "", PONG_END = "0" } = process.env;
const END = Number.parseInt(PONG_END, 10);
const SENDERS = 3;

const createPool = (max: number) => {
  const pool = new Pool({ max });

  // Somebody closed a connection that nobody used.
  pool.on("error", () => {});

  return pool;
};

const { notify, person, worker } = createApp({
  pool: createPool(12),
  url: PONG_PROVIDER,
  gone: async () => {
    await fetch(`${PONG_PROVIDER}/gone`, { method: "POST" });
  },
});

// Pong has a pool of its own here. What it forgets to listen to has to end this process.
const pool = createPool(4);

pool.on("connect", (client) => {
  client.on("error", () => {});
});

const { message, code, letter, ring } = notify.crash;

const names: ("message" | "code" | "ring")[] = ["message", "code", "ring"];
const LETTERS = 9;

/** Most of them stay. A guest is forgotten again and again, also while something is on its way to them. */
const pickPerson = () => {
  if (random(6) === 0) {
    return { id: `guest${random(3)}` };
  }

  return { id: `p${random(12)}` };
};

/** Mostly now, and sometimes so late that the history is over before it leaves. */
const pickTime = () => {
  if (random(8) === 0) {
    return { at: new Date(Date.now() + random(4_000)) };
  }

  return {};
};

/** The table of the app says what was committed. What this process believes does not count, because it can die at any moment. */
const sendOne = async () => {
  const thing = crypto.randomUUID();
  const to = pickPerson();
  const data = { thing, room: `r${random(3)}` };
  const name = names[random(names.length)] ?? "message";
  const send = { message, code, ring }[name];

  await runInTransaction(pool, async (tx) => {
    await tx.query("insert into thing (id, name) values ($1, $2)", [
      thing,
      name,
    ]);
    await send({ to, ...data }, { tx, ...pickTime() });

    if (random(5) === 0) {
      throw new Error("The app changed its mind");
    }
  });

  if (random(4) === 0) {
    await send({ to, ...data }, { tx: "none" });
  }

  if (random(6) === 0) {
    await sleep(random(1_200));
    await pool.query("update thing set is_cancelled = true where id = $1", [
      thing,
    ]);
    await send.cancel({ to, ...data });
  }
};

/** Many at once, or nothing would ever travel together. */
const sendLetters = async () => {
  const letters = Array.from({ length: 1 + random(LETTERS) }, () => ({
    to: pickPerson(),
    thing: crypto.randomUUID(),
    room: "",
  }));

  await runInTransaction(pool, async (tx) => {
    for (const one of letters) {
      await tx.query("insert into thing (id, name) values ($1, 'letter')", [
        one.thing,
      ]);
      await letter(one, { tx });
    }
  });

  const [first] = letters;

  if (first !== undefined && random(3) === 0) {
    await sleep(random(300));
    await pool.query("update thing set is_cancelled = true where id = $1", [
      first.thing,
    ]);
    await letter.cancel(first);
  }
};

/** It was rolled back, or the connection broke. The database knows. */
const rest = () => sleep(random(40));

const keepSending = async () => {
  while (Date.now() < END) {
    await sendOne().catch(rest);
    await rest();

    if (random(4) === 0) {
      await sendLetters().catch(rest);
    }
  }
};

const keepForgetting = async () => {
  while (Date.now() < END) {
    await sleep(random(1_500));
    await person({ user: { id: `guest${random(3)}` } })
      .forget()
      .catch(rest);
  }
};

const work = async () => {
  const running = await worker.start();

  if (running.status === "running") {
    return;
  }

  await sleep(50);
  await work();
};

console.error = () => {};

// The judge is gone, so nobody would ever end this.
process.on("disconnect", () => process.exit());

await Promise.all([
  work(),
  keepForgetting(),
  ...Array.from({ length: SENDERS }, keepSending),
]);
