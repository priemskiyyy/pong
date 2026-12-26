import { invite } from "src/invitations";
import { expect, test } from "vitest";
import { read, start } from "./world";

const guests = ["eve@mail.example", "kim@mail.example"];
const [eve, kim] = guests;

test("an email to somebody who has no account", async () => {
  const { notify, advance, outbox } = start({ guests });

  await invite(notify, { email: eve, team: "Design" });
  await advance("1m");

  expect(read(outbox.email)).toEqual([`${eve}: You are invited to Design`]);
});

test("a double click is one email", async () => {
  const { notify, advance, outbox } = start({ guests });

  await invite(notify, { email: eve, team: "Design" });
  await advance("2s");
  await invite(notify, { email: eve, team: "Design" });
  await advance("30s");

  expect(outbox.email).toHaveLength(1);
});

test("a click after more than a minute is another one", async () => {
  const { notify, advance, outbox } = start({ guests });

  await invite(notify, { email: eve, team: "Design" });
  await advance("2m");
  await invite(notify, { email: eve, team: "Design" });
  await advance("1m");

  expect(outbox.email).toHaveLength(2);
});

test("another team and another guest have invitations of their own", async () => {
  const { notify, advance, outbox } = start({ guests });

  await invite(notify, { email: eve, team: "Design" });
  await invite(notify, { email: eve, team: "Sales" });
  await invite(notify, { email: kim, team: "Design" });
  await advance("1m");

  expect(outbox.email).toHaveLength(3);
});
