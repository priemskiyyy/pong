import { putOnTop } from "src/engine/settling/putOnTop";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import { isWaiting } from "src/testing/store/isWaiting";
import { toDelivery } from "src/testing/store/toDelivery";
import { expect, test } from "vitest";

const left = 1_000;

const toEntry = (id: string) =>
  toDelivery(id, {
    copy: { title: id, text: "", link: "https://acme.example" },
    lifecycle: { state: "done", left, receipts: [], asks: null },
  });

test("two workers at the same moment: the second one waits, and comes on top of the first", async () => {
  const database = new MemoryDatabase();
  const first = database.open();
  const second = database.open();
  const one = await putOnTop(first, toEntry("1"));

  await first.deliveries.write(one);

  const waiting = putOnTop(second, toEntry("2"));

  expect(await isWaiting(waiting)).toBe(true);
  first.commit();
  expect(one).toEqual(toEntry("1"));
  expect(await waiting).toMatchObject({ lifecycle: { left: left + 1 } });
});
