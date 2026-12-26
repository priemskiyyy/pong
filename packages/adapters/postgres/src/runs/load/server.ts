import type { Rate } from "@priemskiyyy/pong";
import { Pool } from "pg";
import { createApp } from "src/runs/load/createApp";

const { PONG_PROVIDER = "", PONG_RATE } = process.env;

const readRate = (): Rate | null => {
  if (PONG_RATE === undefined) {
    return null;
  }

  return `${Number.parseInt(PONG_RATE, 10)}/s`;
};

const { worker } = createApp({
  pool: new Pool(),
  url: PONG_PROVIDER,
  rate: readRate(),
});

const running = await worker.start();

if (running.status === "failed") {
  throw running.error;
}
