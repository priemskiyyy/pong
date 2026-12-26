/** Several at the same time, but never more than there are hands. Waits for all of them, also if one throws. */
export const workThrough = async <Item, Value>(
  items: Item[],
  hands: number,
  run: (item: Item) => Promise<Value>,
): Promise<Value[]> => {
  const values: Value[] = [];
  const waiting = items.entries();

  const work = async () => {
    for (const [index, item] of waiting) {
      values[index] = await run(item);
    }
  };

  const ended = await Promise.allSettled(Array.from({ length: hands }, work));

  for (const end of ended) {
    if (end.status === "rejected") {
      throw end.reason;
    }
  }

  return values;
};
