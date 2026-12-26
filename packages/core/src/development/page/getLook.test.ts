import { getLook } from "src/development/page/getLook";
import { expect, test } from "vitest";

test("a letter looks like what is in it, and a channel that nobody knows shows its data", () => {
  expect(
    getLook({
      subject: "Hello",
      html: "<p>Hi</p>",
      text: "Hi",
      attachments: [{ filename: "a.pdf" }, { name: "b.pdf" }, { content: "" }],
    }),
  ).toEqual({
    type: "email",
    subject: "Hello",
    html: "<p>Hi</p>",
    text: "Hi",
    files: ["a.pdf", "b.pdf", "A file"],
  });
  expect(getLook({ title: "Hello", body: "Hi", link: "/a" })).toEqual({
    type: "card",
    title: "Hello",
    text: "Hi",
    link: "/a",
  });
  expect(getLook({ text: "Hi" })).toEqual({ type: "text", text: "Hi" });
  expect(getLook({ blocks: [] })).toEqual({ type: "data" });
  expect(getLook("Hi")).toEqual({ type: "data" });
});
