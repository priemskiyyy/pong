import type { CheckedLock, Lock } from "src/index";
import { examples } from "src/sample/examples";
import { served } from "src/sample/server";
import { checkLock } from "src/testing";

const { account, chat } = examples;

export const verifyLock = async (file: Lock, checked: CheckedLock) => {
  await checkLock(served, { examples, lock: null });

  // @ts-expect-error without the file, everything would be new and nothing would break
  await checkLock(served, { examples });

  // @ts-expect-error the text of a file is not read yet
  await checkLock(served, { examples, lock: "{}" });

  // @ts-expect-error the orders have no examples
  await checkLock(served, { examples: { account, chat }, lock: file });

  // @ts-expect-error each list has reasons of its own, and "gone" breaks
  checked.news.some(({ reason }) => reason === "gone");

  // @ts-expect-error a name can be missing in a file
  return file.notifications["chat.newMessage"].channels;
};
