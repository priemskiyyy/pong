import type { Kind, StoreTransaction } from "@priemskiyyy/pong";
import { openRow } from "src/rows/openRow";
import { toJson } from "src/rows/toJson";
import { toTime } from "src/rows/toTime";
import { createFinder } from "src/store/createFinder";
import { listTexts } from "src/store/listTexts";
import type { Query } from "src/types/internal/Query";

const WAITS = "state in ('pending', 'doubtful')";

/** In this order. The first one that has something due wins. */
const KINDS: Kind[] = ["urgent", "activity", "news"];

/** Every pair of channel and name that something waits for. It jumps from one to the next in the index, so that 50,000 newsletters count as one. */
const WAITING = `waiting as (
  (
    select channel, name from pong.delivery
    where ${WAITS}
    order by channel, name
    limit 1
  )
  union all
  select next.channel, next.name
  from waiting, lateral (
    select channel, name from pong.delivery
    where ${WAITS} and (channel, name) > (waiting.channel, waiting.name)
    order by channel, name
    limit 1
  ) as next
)`;

/** What this server can send, from a list like `[{ "channel": "push", "names": ["chat.newMessage"] }]`. */
const KNOWN = `known as (
  select entry ->> 'channel' as channel, name
  from json_array_elements($1::text::json) as entry,
    json_array_elements_text(entry -> 'names') as name
)`;

/** What waits for a worker, and when the next one has to look. */
export const createQueue = (
  query: Query,
): Pick<
  StoreTransaction["deliveries"],
  "due" | "unknown" | "abandoned" | "unconfirmed" | "next"
> => {
  const { findAll, findOne } = createFinder(query);

  return {
    due: ({ known, kinds, now }) => {
      const asked = KINDS.filter((kind) => kinds.includes(kind));

      // One question for each kind, so that a code never looks at the newsletters in front of it. The next one is only asked if there was no answer.
      const questions = asked.map((kind, index) => {
        const nothingBefore = asked
          .slice(0, index)
          .map((before) => ` and not exists (select from ${before})`);

        return `${kind} as (
          select * from pong.delivery
          where ${WAITS} and channel = $1::text and kind = '${kind}'
            and name = any(${listTexts(2)})
            and due_at <= $3::text::timestamptz${nothingBefore.join("")}
          order by due_at, place
          limit 1
          for update skip locked
        )`;
      });

      const answers = asked.map((kind) => `select * from ${kind}`);

      return findOne(
        `with ${questions.join(", ")}
        select row_to_json(found)::text as row
        from (${answers.join(" union all ")}) as found`,
        [known.channel, toJson(known.names), toTime(now)],
      );
    },
    unknown: ({ known, before }) =>
      findOne(
        `with recursive ${WAITING}, ${KNOWN}
        select row_to_json(found)::text as row
        from (
          select * from waiting
          where not exists (
            select from known
            where known.channel = waiting.channel and known.name = waiting.name
          ) and not exists (
            select from pong.delivery as other
            where other.channel = waiting.channel and other.name = waiting.name
              and other.state = 'done' and other.left_at > $2::text::timestamptz
          )
        ) as stranger, lateral (
          select * from pong.delivery as delivery
          where ${WAITS} and delivery.channel = stranger.channel
            and delivery.name = stranger.name
            and due_at <= $2::text::timestamptz
          order by due_at
          limit 1
          for update skip locked
        ) as found
        limit 1`,
        [toJson(known), toTime(before)],
      ),
    abandoned: ({ now }) =>
      findOne(
        `select row_to_json(found)::text as row
        from (
          select * from pong.delivery
          where state in ('claimed', 'sending') and lease_until <= $1::text::timestamptz
          order by lease_until
          limit 1
          for update skip locked
        ) as found`,
        [toTime(now)],
      ),
    unconfirmed: ({ channel, now, max }) =>
      findAll(
        `with found as (
          select * from pong.delivery
          where channel = $1::text and asks_at <= $2::text::timestamptz
          order by asks_at
          limit $3::text::int
          for update skip locked
        )
        select row_to_json(found)::text as row from found order by asks_at, place`,
        [channel, toTime(now), `${max}`],
      ),
    next: async ({ known }) => {
      const [row] = await query(
        `with recursive ${WAITING}, ${KNOWN}, first as (
          select waiting.channel, exists (
            select from known
            where known.channel = waiting.channel and known.name = waiting.name
          ) as is_known, (
            select min(due_at) from pong.delivery as delivery
            where ${WAITS} and delivery.channel = waiting.channel
              and delivery.name = waiting.name
          ) as due_at
          from waiting
        ), channel as (
          select channel as name, min(due_at) as due_at
          from first where is_known group by channel
        ), asked as (
          select asks.name, asks.due_at
          from (select distinct channel from known) as mine, lateral (
            select mine.channel as name, min(asks_at) as due_at
            from pong.delivery
            where channel = mine.channel and asks_at is not null
          ) as asks
          where asks.due_at is not null
        )
        select json_build_object(
          'known', (select coalesce(json_agg(channel), '[]') from channel),
          'unknown', (select min(due_at) from first where not is_known),
          'lease', (
            select min(lease_until) from pong.delivery
            where state in ('claimed', 'sending')
          ),
          'asks', (select coalesce(json_agg(asked), '[]') from asked)
        )::text as row`,
        [toJson(known)],
      );

      const { list, time, orNull } = openRow(row);

      const listChannels = (column: string) =>
        list(column).map((channel) => {
          const { text, time } = openRow(channel);

          return { channel: text("name"), due: time("due_at") };
        });

      return {
        known: listChannels("known"),
        unknown: orNull("unknown", time),
        lease: orNull("lease", time),
        asks: listChannels("asks"),
      };
    },
  };
};
