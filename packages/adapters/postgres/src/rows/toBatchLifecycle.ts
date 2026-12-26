import type { StoredBatch } from "@priemskiyyy/pong";
import { isRecord } from "src/rows/isRecord";
import type { openRow } from "src/rows/openRow";

const STATES = ["open", "void", "sending", "doubtful", "answered"];

const isLifecycle = (value: unknown): value is StoredBatch["lifecycle"] =>
  isRecord(value) &&
  typeof value.state === "string" &&
  STATES.includes(value.state);

/** Nobody asks for a part of it, so it is one column, exactly as it was written. */
export const toBatchLifecycle = ({ json }: ReturnType<typeof openRow>) =>
  json("lifecycle", isLifecycle);
