import type { Pool, PoolClient } from "pg";
import { traffic } from "src/testing/traffic.fixture";
import type { PgClient } from "src/types/PgClient";
import type { PgPool } from "src/types/PgPool";

const followClient = (client: PoolClient) => {
  const query: PgClient["query"] = (text, values) =>
    traffic.follow(() => client.query(text, values));

  return {
    query,
    release: (error?: Error | boolean) => client.release(error),
    on: (event: "error", listener: (error: Error) => void) =>
      client.on(event, listener),
    off: (event: "error", listener: (error: Error) => void) =>
      client.off(event, listener),
  };
};

/** The same pool, as Pong uses it and as an app does. Everything that goes through it is counted. */
export const followPool = (pool: Pool) => {
  const connect = () => traffic.follow(() => pool.connect());

  const forPong: PgPool = {
    totalCount: pool.totalCount,
    connect: (callback) => {
      connect().then(
        (client) => callback(undefined, followClient(client)),
        (error: Error) => callback(error, undefined),
      );
    },
  };

  return {
    forPong,
    forApp: { connect: async () => followClient(await connect()) },
  };
};
