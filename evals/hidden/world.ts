import { createTestPong } from "@priemskiyyy/pong/testing";
import { tables } from "src/db";
import { served } from "src/server";
import { beforeEach } from "vitest";

const before = structuredClone(tables);

beforeEach(() => {
  Object.assign(tables, structuredClone(before));
});

const toPerson = ({ email, phone, pushToken, ...user }) => ({
  ...user,
  addresses: { push: pushToken, sms: phone, email, inbox: user.id },
});

export const guest = (email) => ({
  id: email,
  name: email,
  locale: "en",
  zone: "Europe/Berlin",
  addresses: { email },
});

/** Four in Berlin and ten in New York, so nobody sleeps, unless a test says something else. */
export const start = ({ now = "2026-03-02T15:00:00Z", guests = [] } = {}) =>
  createTestPong(served, {
    now: new Date(now),
    people: {
      user: tables.users.map(toPerson),
      guest: guests.map(guest),
    },
  });

/** Who got what, as `bob: title`. */
export const read = (letters) =>
  letters.map(({ address, content }) =>
    `${address}: ${content.title ?? content.subject ?? content.text}`.trim(),
  );
