import { WHOLE } from "src/migrations/WHOLE";

/** One row for each person a notification was sent to, one for each channel it goes through, and what came of both. Times are the clock of the app, and `place` is the order of inserting. */
export const TABLES = [
  // the name of a send that is still inside of its transaction
  `create domain pong.inside as text check (
    coalesce(strpos(current_setting('pong.sends', true), value), 0) > 0
  )`,
  `create table pong.message (
    id text primary key,
    place bigint generated always as identity,
    name text not null,
    person text not null,
    key text, -- null once the same may be sent again
    data jsonb, -- as it was sent; secrets are sealed
    group_key text,
    sent_at timestamptz not null,
    seen_at timestamptz,
    trace text, -- where it was sent, as a W3C traceparent
    emptied_at timestamptz, -- since when only the key is left
    check ((data is null) = (emptied_at is not null))
  )`,
  `create unique index message_key on pong.message (person, name, key) where key is not null`,
  `create index message_person on pong.message (person, name, sent_at)`,
  `create index message_data on pong.message using gin (data jsonb_path_ops) where data is not null`,
  `create index message_unseen on pong.message (person) where seen_at is null and data is not null`,
  `create index message_whole on pong.message (sent_at, place) where data is not null`,
  `create index message_empty on pong.message (emptied_at) where emptied_at is not null`,
  `create table pong.delivery (
    id text primary key,
    place bigint generated always as identity,
    name text not null,
    kind text not null check (kind in ('urgent', 'activity', 'news')),
    channel text not null,
    person text not null,
    group_key text,
    unless_channel text, -- the channel that has to fail first
    start_at timestamptz not null,
    due_at timestamptz not null,
    wakes text not null check (wakes in ('time', 'channel', 'line')), -- what can make it due earlier
    line text, -- an address that takes only so many in a while
    line_place bigint,
    tries int not null,
    state text not null check (state in ('pending', 'claimed', 'sending', 'doubtful', 'done')),
    lease_id text,
    lease_until timestamptz,
    request json, -- what was really sent, so that a retry sends the same
    doubt text,
    left_at timestamptz,
    receipts jsonb, -- the ids at the provider, one for each address, and what it said later
    asks_at timestamptz, -- when to ask the provider what became of it
    messages json not null,
    copy json, -- what an inbox shows
    check ((wakes = 'line') = (line is not null and line_place is not null))
  )`,
  `create index delivery_due on pong.delivery (channel, kind, due_at, place) where state in ('pending', 'doubtful')`,
  `create index delivery_known on pong.delivery (channel, name, due_at) where state in ('pending', 'doubtful')`,
  `create index delivery_lease on pong.delivery (lease_until) where state in ('claimed', 'sending')`,
  `create index delivery_batch on pong.delivery ((request ->> 'batch')) where state in ('sending', 'doubtful')`,
  `create index delivery_line on pong.delivery (line, line_place) where line is not null and state in ('pending', 'claimed')`,
  `create index delivery_group on pong.delivery (person, group_key) where group_key is not null`,
  `create index delivery_person on pong.delivery (person, channel, left_at)`,
  `create index delivery_left on pong.delivery (channel, name, left_at) where left_at is not null`,
  // it keeps only hashes, because a provider may give an id of any length
  `create index delivery_receipt on pong.delivery using gin (jsonb_path_query_array(receipts, '$[*].id') jsonb_path_ops)
    with (fastupdate = off) where receipts is not null`,
  `create index delivery_asks on pong.delivery (channel, asks_at) where asks_at is not null`,
  `create index delivery_inbox on pong.delivery (person, left_at, place) where copy is not null and left_at is not null`,
  `create table pong.delivery_message (
    message text not null,
    delivery text not null,
    primary key (message, delivery)
  )`,
  `create index delivery_message_delivery on pong.delivery_message (delivery)`,
  ...WHOLE,
  `create table pong.history (
    place bigint generated always as identity primary key,
    message text not null,
    channel text not null,
    at timestamptz not null,
    outcome json not null
  )`,
  `create index history_message on pong.history (message, place)`,
  // the name '*' is the big switch of a channel
  `create table pong.preference (
    person text not null,
    name text not null,
    channel text not null,
    wanted boolean not null,
    primary key (person, name, channel)
  )`,
  // the links to leave
  `create table pong.token (
    token text primary key,
    person text not null,
    name text not null,
    channel text not null,
    unique (person, name, channel)
  )`,
  // the speed of a channel, or of one address
  `create table pong.pace (
    name text primary key,
    free_at timestamptz not null,
    person text
  )`,
  `create index pace_person on pong.pace (person) where person is not null`,
  `create index pace_free on pong.pace (free_at)`,
  // many deliveries in one request
  `create table pong.batch (
    id text primary key,
    changed_at timestamptz not null,
    lifecycle json not null
  )`,
  `create index batch_changed on pong.batch (changed_at)`,
];
