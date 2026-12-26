import { ann, bob, guest, noon, ops } from "src/laws/people.fixture";
import { served } from "src/sample/server";
import { createTestPong } from "src/testing/createTestPong";

/** The whole sample app, at noon, with Bob and Ann. */
export const start = ({ now = noon, users = [bob, ann] } = {}) =>
  createTestPong(served, {
    now,
    people: { user: users, team: [ops], guest: [guest] },
  });
