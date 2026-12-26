import { getId } from "src/engine/values/getId";
import { readList } from "src/engine/values/readList";
import { writeId } from "src/engine/values/writeId";
import type { EntityImplementation } from "src/types/internal/EntityImplementation";
import type { Settle } from "src/types/internal/Settle";

/** Reads all of them at once, and finds each by its id. */
export const loadEntities = async (
  settle: Settle,
  { name, id: schema, load }: { name: string } & EntityImplementation,
  ids: unknown[],
): Promise<(id: unknown) => unknown> => {
  const toKey = (id: unknown) => writeId(schema, id);
  const wanted = new Map(ids.map((id) => [toKey(id), id]));

  const found = await readList(
    settle,
    `load of ${name}`,
    load([...wanted.values()]),
  );

  const byKey = new Map(found.map((one) => [toKey(getId(one)), one]));

  return (id) => byKey.get(toKey(id));
};
