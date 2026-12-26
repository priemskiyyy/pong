import { type } from "arktype";
import { secret } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { bob, none, noon } from "src/laws/people.fixture";
import { pretend } from "src/laws/pretend.fixture";
import { pong } from "src/sample/pong";
import { createTestPong } from "src/testing/createTestPong";
import * as v from "valibot";
import { expect, test } from "vitest";
import { z } from "zod";

test.each([
  { name: "ArkType", schema: type("string.integer") },
  { name: "ArkType and a list", schema: type("'a' | 'b'") },
  { name: "Valibot", schema: v.pipe(v.string(), v.regex(/^\d{6}$/)) },
  { name: "Zod", schema: z.string().regex(/^\d{6}$/) },
])(
  "a secret that does not fit is not repeated in the error, with $name",
  async ({ schema }) => {
    const code = pong.notification({
      ...hello,
      kind: "urgent",
      data: { attempt: z.string(), code: secret(schema) },
      channels: { sms: { content: () => ({ text: "" }) } },
    });

    const { notify } = createTestPong(pong.serve({ a: { code } }), {
      now: noon,
      people: { user: [bob] },
    });

    const sending = notify.a.code(
      { to: bob, attempt: "1", code: pretend("hunter2") },
      none,
    );

    await expect(sending).rejects.toMatchObject({
      code: "INVALID_DATA",
      message: "code does not fit its schema",
    });
  },
);
