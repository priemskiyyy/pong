import type { Outcome } from "@priemskiyyy/pong";
import type { Pool } from "pg";
import { getFate } from "src/runs/crash/getFate";
import type { Phone } from "src/runs/crash/getFate";
import type { Mailbox } from "src/runs/crash/Mailbox";
import { Tally } from "src/runs/crash/Tally";
import { z } from "zod";

const CHANNELS = {
  message: ["push", "email"],
  code: ["push", "sms"],
  letter: ["mail"],
  ring: ["ring"],
};

const PHONES: Phone[] = ["ring1", "ring2"];

const Row = z.object({
  id: z.string(),
  name: z.enum(["message", "code", "letter", "ring"]),
  is_cancelled: z.boolean(),
  copies: z.number(),
  forgotten: z.number(),
  is_torn: z.boolean(),
  outcomes: z.record(
    z.string(),
    z.object({
      status: z.string(),
      by: z.string().optional(),
      reason: z.string().optional(),
    }),
  ),
});

/** How often it has to have arrived if this is what `explain` says. */
const EXPECTED: { [Status in Outcome["status"]]: number[] } = {
  pending: [],
  submitted: [1],
  delivered: [],
  dropped: [0],
  skipped: [0],
  failed: [0],
  indeterminate: [0, 1],
};

const EXPECTATIONS = new Map<string, number[]>(Object.entries(EXPECTED));

/** The same for two phones: which ones it can have reached, by what the provider says later. */
const judgeRing = (
  mailbox: Mailbox,
  thing: string,
  { status, reason }: { status: string; reason?: string | undefined },
) => {
  const taken = PHONES.filter((phone) => mailbox.count(phone, thing) > 0);
  const fates = taken.map((phone) => getFate(phone, thing));

  if (status === "submitted") {
    return taken.length > 0;
  }

  if (status === "delivered") {
    return fates.includes("arrived");
  }

  // This provider refuses no phone. It can be busy for one while it takes the other, and then that one is not asked again.
  if (status === "failed") {
    const reached = reason === "address-gone" ? PHONES.length : 1;

    return taken.length === reached && fates.every((fate) => fate === "gone");
  }

  if (status === "dropped") {
    return taken.length === 0;
  }

  return status === "indeterminate";
};

/** Compares what the app committed, what Pong says became of it, and what arrived. */
export const judge = async (pool: Pool, mailbox: Mailbox) => {
  const violations = new Tally();
  const outcomes = new Tally();

  for (const violation of mailbox.violations) {
    violations.add(violation);
  }

  const { rows } = await pool.query(`
    with sent as (
      select id, data ->> 'thing' as thing from pong.message where data is not null
      union all
      select id, data ->> 'thing' from cleaned_message
    ), forgotten as (
      select data ->> 'thing' as thing, count(*)::int as forgotten
      from forgotten_message group by thing
    ), told as (
      select message, channel, outcome, place from pong.history
      union all
      select message, channel, outcome, place from cleaned_history
    ), counted as (
      select thing, count(*)::int as copies from sent group by thing
    ), last as (
      select distinct on (sent.thing, told.channel)
        sent.thing, told.channel, told.outcome
      from sent join told on told.message = sent.id
      order by sent.thing, told.channel, told.place desc
    ), ended as (
      select thing, json_object_agg(channel, outcome) as outcomes
      from last group by thing
    ), torn as (
      select distinct trip.thing from trip
      join trip as other on other.batch = trip.batch
      join forgotten on forgotten.thing = other.thing
    )
    select thing.id, thing.name, thing.is_cancelled,
      coalesce(counted.copies, 0) as copies,
      coalesce(forgotten.forgotten, 0) as forgotten,
      coalesce(ended.outcomes, '{}') as outcomes,
      torn.thing is not null as is_torn
    from thing
    left join counted on counted.thing = thing.id
    left join forgotten on forgotten.thing = thing.id
    left join ended on ended.thing = thing.id
    left join torn on torn.thing = thing.id
  `);

  const things = z.array(Row).parse(rows);
  const committed = new Set(things.map(({ id }) => id));

  for (const thing of mailbox.listThings()) {
    if (!committed.has(thing)) {
      violations.add("it was rolled back, and it arrived");
    }
  }

  for (const thing of things) {
    for (const phone of PHONES) {
      if (mailbox.count(phone, thing.id) > thing.copies + thing.forgotten) {
        violations.add("one phone rang twice");
      }
    }

    // Nobody knows any more what became of it. If it was sent again after that, it was new.
    if (thing.forgotten > 0) {
      for (const channel of CHANNELS[thing.name]) {
        const arrived = mailbox.count(channel, thing.id);

        if (arrived > thing.forgotten + thing.copies) {
          violations.add(`somebody was forgotten, and got a ${channel} twice`);
        }
      }

      continue;
    }

    if (thing.copies !== 1) {
      violations.add(`${thing.copies} messages about one ${thing.name}`);
    }

    for (const channel of CHANNELS[thing.name]) {
      const outcome = thing.outcomes[channel];
      const { status = "nothing", by, reason } = outcome ?? {};
      const said = [status, by, reason].filter(Boolean).join(" ");
      const label = `${thing.name} by ${channel}: ${said}`;
      const places = channel === "ring" ? PHONES : [channel];

      const arrived = places
        .map((place) => mailbox.count(place, thing.id))
        .reduce((sum, count) => sum + count);

      outcomes.add(label);

      const isTrue =
        channel === "ring"
          ? judgeRing(mailbox, thing.id, { status, reason })
          : EXPECTATIONS.get(status)?.includes(arrived) === true;

      if (!isTrue) {
        violations.add(`${label}, and it arrived ${arrived} times`);
      }

      if (status === "dropped" && !(by === "cancelled" && thing.is_cancelled)) {
        violations.add(`${label}, and nobody cancelled it`);
      }

      // Whoever cancels it in the middle of a doubt does not want to know any more. And a batch cannot be repeated without somebody who was forgotten.
      if (
        status === "indeterminate" &&
        channel !== "push" &&
        !thing.is_cancelled &&
        !thing.is_torn
      ) {
        violations.add(`${label}, although its provider remembers the key`);
      }
    }

    const { push, sms } = thing.outcomes;

    if (
      thing.name === "code" &&
      push?.status === "failed" &&
      sms?.status !== "submitted" &&
      !thing.is_cancelled
    ) {
      violations.add("the push failed, and there was no sms");
    }
  }

  const { rowCount: cleaned } = await pool.query("select from cleaned_message");
  const forgotten = things.filter((thing) => thing.forgotten > 0);

  return {
    violations,
    outcomes,
    things: things.length,
    cleaned: cleaned ?? 0,
    forgotten: forgotten.length,
  };
};
