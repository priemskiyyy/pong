import { tables } from "src/db";
import { planSummary, skipSummary } from "src/summaries";
import { expect, test } from "vitest";
import { start } from "./world";

const bob = { id: "bob" };
const ann = { id: "ann" };
const day = "2026-03-03";

/** The evening before, at eight in Berlin. */
const now = "2026-03-02T19:00:00Z";

test("at nine where the person lives", async () => {
  const { notify, advance, outbox } = start({ now });

  await planSummary(notify, { to: bob, day });
  await planSummary(notify, { to: ann, day });
  await advance("2d");

  expect(
    outbox.email.map(({ address, at }) => `${address} ${at.toISOString()}`),
  ).toEqual([
    "bob@acme.example 2026-03-03T08:00:00.000Z",
    "ann@acme.example 2026-03-03T14:00:00.000Z",
  ]);
  expect(outbox.email[0]?.content.subject).toBe("Your day");
  expect([...outbox.push, ...outbox.sms]).toEqual([]);
});

test("the job runs twice, and there is one email", async () => {
  const { notify, advance, outbox } = start({ now });

  await planSummary(notify, { to: bob, day });
  await advance("1h");
  await planSummary(notify, { to: bob, day });
  await advance("2d");

  expect(outbox.email).toHaveLength(1);
});

test("no open task at nine, no email", async () => {
  const { notify, advance, outbox } = start({ now });

  await planSummary(notify, { to: bob, day });
  await advance("3h");
  tables.tasks[0].isDone = true;
  await advance("2d");

  expect(outbox.email).toEqual([]);
});

test("taken back for this person and this day, and for nobody else", async () => {
  const { notify, advance, outbox } = start({ now });

  await planSummary(notify, { to: bob, day });
  await planSummary(notify, { to: ann, day });
  await skipSummary(notify, { to: bob, day: "2026-03-04" });
  await advance("1h");
  await skipSummary(notify, { to: ann, day });
  await advance("2d");

  expect(outbox.email.map(({ address }) => address)).toEqual([
    "bob@acme.example",
  ]);
});

test("the next day has a summary of its own", async () => {
  const { notify, advance, outbox } = start({ now });

  await planSummary(notify, { to: bob, day });
  await advance("1d");
  await planSummary(notify, { to: bob, day: "2026-03-04" });
  await advance("1d");

  expect(outbox.email).toHaveLength(2);
});
