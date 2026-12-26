import type { Sent } from "src/races/types/Sent";

export type ModelOptions = {
  sent: Sent;
  /** A worker can fall asleep before one of so many statements: about as many as there are from its first look at the database to the answer of the provider. */
  naps: number;
};
