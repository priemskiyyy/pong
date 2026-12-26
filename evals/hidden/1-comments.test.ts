import { tellAboutComment } from "src/comments";
import { tables } from "src/db";
import { expect, test } from "vitest";
import { read, start } from "./world";

const bob = { id: "bob" };
const ann = { id: "ann" };
const comment = { id: "c1" };

test("a mention and a follower, by push and in the inbox", async () => {
  const { notify, advance, outbox } = start();

  await tellAboutComment(notify, {
    comment,
    mentioned: [bob],
    followers: [ann],
  });
  await advance("5m");

  expect(read(outbox.push).sort()).toEqual([
    "anns-phone: Ann commented",
    "bobs-phone: Ann mentioned you",
  ]);
  expect(outbox.inbox).toHaveLength(2);
  expect(outbox.email).toEqual([]);
  expect(outbox.push[0]?.content.body).toBe("Is this still true?");
});

test("mentioned and following: one message, about the mention", async () => {
  const { notify, advance, outbox } = start();

  await tellAboutComment(notify, {
    comment,
    mentioned: [bob],
    followers: [bob, ann],
  });
  await advance("5m");

  expect(read(outbox.push).sort()).toEqual([
    "anns-phone: Ann commented",
    "bobs-phone: Ann mentioned you",
  ]);
  expect(outbox.inbox).toHaveLength(2);
});

test("whoever may not read it when it goes out gets nothing", async () => {
  const { notify, advance, outbox } = start();

  await tellAboutComment(notify, {
    comment,
    mentioned: [bob],
    followers: [ann],
  });
  tables.documents[0].readers = ["ann"];
  await advance("5m");

  expect(read(outbox.push)).toEqual(["anns-phone: Ann commented"]);
  expect(outbox.inbox).toHaveLength(1);
});

test("the words are those of the moment when it goes out", async () => {
  const { notify, advance, outbox } = start();

  await tellAboutComment(notify, { comment, mentioned: [bob], followers: [] });
  tables.comments[0].text = "Never mind";
  await advance("5m");

  expect(outbox.push[0]?.content.body).toBe("Never mind");
});

test("another comment is another message", async () => {
  const { notify, advance, outbox } = start();

  tables.comments.push({
    id: "c2",
    documentId: "d1",
    author: "Ann",
    text: "And this?",
  });
  await tellAboutComment(notify, { comment, mentioned: [bob], followers: [] });
  await tellAboutComment(notify, {
    comment: { id: "c2" },
    mentioned: [],
    followers: [bob],
  });
  await advance("5m");

  expect(read(outbox.push).sort()).toEqual([
    "bobs-phone: Ann commented",
    "bobs-phone: Ann mentioned you",
  ]);
});
