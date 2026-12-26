import { ann, bob, chair, guest, none, ops } from "src/laws/people.fixture";
import { start } from "src/laws/start.fixture";
import { trace } from "src/sample/trace";
import { expect, test } from "vitest";

test("React Email with a file, Slack for the team, an invite for a stranger, analytics for you", async () => {
  const { notify, advance, outbox } = start();

  trace.tracked.length = 0;
  await notify.orders.receipt({ to: bob, order: chair }, none);
  await notify.orders.paymentFailed(
    { to: ops, payment: { id: "p1" }, order: chair },
    none,
  );
  await notify.account.invite(
    { to: guest, from: ann, team: { id: "t", name: "Design" } },
    none,
  );
  await advance("1m");

  expect(
    outbox.email.map(({ content, address }) => ({
      address,
      subject: content.subject,
      files: content.attachments?.map(({ name }) => name),
    })),
  ).toEqual([
    {
      address: "bob@example.com",
      subject: "Your receipt for Blue chair",
      files: ["receipt.pdf"],
    },
    {
      address: "new@person.example",
      subject: "Ann invited you",
      files: undefined,
    },
  ]);
  expect(outbox.slack.map(({ content }) => content.text)).toEqual([
    expect.stringContaining("https://admin.acme.com/orders/o1"),
  ]);
  expect(
    trace.tracked.filter(({ name }) => name === "notification queued"),
  ).toHaveLength(3);
});
