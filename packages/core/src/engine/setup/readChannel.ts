import { readBatch } from "src/engine/setup/readBatch";
import { readConfirms } from "src/engine/setup/readConfirms";
import { toMilliseconds } from "src/engine/values/toMilliseconds";
import { toPause } from "src/engine/values/toPause";
import type { ChannelImplementation } from "src/types/internal/ChannelImplementation";
import type { OpenChannelOptions } from "src/types/internal/OpenChannelOptions";

/** Every default is the safe one. */
export const readChannel = ({
  content,
  render,
  send,
  secrets = "never",
  silent = false,
  opens = "link",
  inbox = false,
  idempotent,
  rate = {},
  batch,
  confirms = "never",
}: OpenChannelOptions): ChannelImplementation => ({
  content,
  render: render ?? null,
  send,
  isPrivate: secrets === "allowed",
  isSilent: silent,
  opensPage: opens === "page",
  isInbox: inbox,
  remembers: idempotent === undefined ? null : toMilliseconds(idempotent),
  pace: { total: toPause(rate.total), address: toPause(rate.address) },
  batch: readBatch(batch),
  confirms: readConfirms(confirms),
});
