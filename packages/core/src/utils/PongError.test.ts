import { PongError } from "src/utils/PongError";
import { expect, expectTypeOf, test } from "vitest";

test("a misuse has a code to branch on, and keeps its cause", () => {
  const cause = new Error("relation does not exist");

  const error = new PongError({
    code: "STORE_UNAVAILABLE",
    message: "The tables are missing. Run: pong sql",
    cause,
  });

  expect(error).toBeInstanceOf(Error);
  expect(error).toMatchObject({
    name: "PongError",
    code: "STORE_UNAVAILABLE",
    message: "The tables are missing. Run: pong sql",
    cause,
  });
  expectTypeOf(error.code).not.toBeAny();
  expectTypeOf(error.code).not.toEqualTypeOf<string>();
});

test("an error without a cause does not have an empty one", () => {
  const error = new PongError({ code: "INVALID_DATA", message: "No room" });

  expect(error).not.toHaveProperty("cause");
});
