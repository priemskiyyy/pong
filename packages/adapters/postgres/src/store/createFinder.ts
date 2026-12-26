import { toDelivery } from "src/rows/toDelivery";
import type { Query } from "src/types/internal/Query";

/** Asks for deliveries. Every statement answers with whole rows of `pong.delivery`. */
export const createFinder = (query: Query) => {
  const findAll = async (statement: string, values: (string | null)[]) =>
    (await query(statement, values)).map(toDelivery);

  const findOne = async (statement: string, values: (string | null)[]) => {
    const [found] = await findAll(statement, values);

    return found ?? null;
  };

  return { findAll, findOne };
};
