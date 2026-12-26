import type { StoreTransaction } from "@priemskiyyy/pong";
import { cleanUp } from "src/store/cleanUp";
import { createBatches } from "src/store/createBatches";
import { createDeliveries } from "src/store/createDeliveries";
import { createHistory } from "src/store/createHistory";
import { createMessages } from "src/store/createMessages";
import { createPace } from "src/store/createPace";
import { createPreferences } from "src/store/createPreferences";
import { createTokens } from "src/store/createTokens";
import { forgetPerson } from "src/store/forgetPerson";
import type { Query } from "src/types/internal/Query";

/** Postgres takes no text with a zero byte, not even to say that it does not have it. In what is written, it became the same character. */
const withoutZeros =
  (query: Query): Query =>
  (statement, values = []) =>
    query(
      statement,
      values.map((value) => value?.replaceAll("\0", "\ufffd") ?? null),
    );

/** Decides nothing. Every rule is in the engine, and here is only what a database has to say. */
export const createTransaction = (asked: Query): StoreTransaction => {
  const query = withoutZeros(asked);

  return {
    lock: async (name) => {
      await query(
        `select 'null' as row
      from pg_advisory_xact_lock(hashtextextended('pong ' || $1::text, 0))`,
        [name],
      );
    },
    messages: createMessages(query),
    deliveries: createDeliveries(query),
    history: createHistory(query),
    preferences: createPreferences(query),
    tokens: createTokens(query),
    pace: createPace(query),
    batches: createBatches(query),
    forget: (person) => forgetPerson(query, person),
    cleanUp: (which) => cleanUp(query, which),
  };
};
