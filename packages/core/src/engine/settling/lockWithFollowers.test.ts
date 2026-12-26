import { lockWithFollowers } from "src/engine/settling/lockWithFollowers";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import { isWaiting } from "src/testing/store/isWaiting";
import { toDelivery } from "src/testing/store/toDelivery";
import { toMember } from "src/testing/store/toMember";
import { expect, test } from "vitest";

test("whoever moves a message has one of its deliveries already: no deadlock with a worker that finishes the other", async () => {
  const database = new MemoryDatabase();
  const messages = [toMember("m")];
  const sms = toDelivery("1", { channel: "sms", unless: "push", messages });
  const push = toDelivery("2", { messages });

  await database.transaction(async ({ deliveries }) => {
    await deliveries.write(sms);
    await deliveries.write(push);
  });

  const mover = database.open();
  const worker = database.open();

  await mover.deliveries.lock([sms.id]);

  const finishing = lockWithFollowers(worker, [push]);

  expect(await isWaiting(finishing)).toBe(true);
  await expect(mover.deliveries.lock([push.id])).resolves.toEqual([push]);
  mover.commit();
  await expect(finishing).resolves.toEqual([push]);
});
