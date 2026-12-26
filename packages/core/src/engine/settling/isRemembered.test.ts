import { isRemembered } from "src/engine/settling/isRemembered";
import { expect, test } from "vitest";

const request = {
  key: "k",
  began: 1000,
  expires: 5000,
  body: "{}",
  isSealed: false,
  seats: 1,
  messages: [],
};

test("a tenth earlier than the provider says, it counts as forgotten", () => {
  expect(isRemembered(request, 1000, 1899)).toBe(true);
  expect(isRemembered(request, 1000, 1900)).toBe(false);
});

test("nothing is asked again from the moment on when it is useless", () => {
  expect(isRemembered(request, 100_000, 4999)).toBe(true);
  expect(isRemembered(request, 100_000, 5000)).toBe(false);
});

test("a provider that remembers no key is never asked again", () => {
  expect(isRemembered(request, null, 1000)).toBe(false);
});
