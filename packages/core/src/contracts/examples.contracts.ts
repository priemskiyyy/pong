import type { ExamplesOf } from "src/index";
import {
  bob,
  chair,
  design,
  guest,
  ops,
  toMessage,
} from "src/laws/people.fixture";
import * as chat from "src/sample/chat.notifications";
import { examples } from "src/sample/examples";
import { pong } from "src/sample/pong";
import { served } from "src/sample/server";
import { testNotifications } from "src/testing";

const small = pong.serve({ chat });

type Small = ExamplesOf<typeof small>;

const { incomingCall, newMessage } = examples.chat;
const people = { user: [bob], guest: [guest], team: [ops] };

const test = (_name: string, _run: () => Promise<void>) => {};

export const verifyExamples = () => {
  const all = { chat: { newMessage, incomingCall } } satisfies Small;

  // @ts-expect-error a new notification without an example
  const forgotten = { chat: { newMessage } } satisfies Small;

  const empty = {
    // @ts-expect-error an empty list is no example
    chat: { ...all.chat, newMessage: [] },
  } satisfies Small;

  const old = {
    // @ts-expect-error nobody serves it any more
    chat: { ...all.chat, oldMessage: [] },
  } satisfies Small;

  const [{ data, loaded }] = newMessage;

  const unloaded = {
    chat: {
      ...all.chat,
      // @ts-expect-error message and room are entities, and nothing says what they would load
      newMessage: [{ data }],
    },
  } satisfies Small;

  const half = {
    chat: {
      ...all.chat,
      newMessage: [
        {
          data,
          // @ts-expect-error a room has a name, too
          loaded: { ...loaded, room: design },
        },
      ],
    },
  } satisfies Small;

  const mixed = {
    chat: {
      ...all.chat,
      newMessage: [
        {
          // @ts-expect-error the id of an order where the one of a room belongs
          data: { message: toMessage("m1"), room: chair },
          loaded,
        },
      ],
    },
  } satisfies Small;

  const [code] = examples.account.signInCode;

  const wrong = {
    ...examples,
    account: {
      ...examples.account,
      signInCode: [
        // @ts-expect-error a code has no entity, so nothing is loaded
        { ...code, loaded: { attempt: { id: "a1" } } },
      ],
    },
  } satisfies ExamplesOf<typeof served>;

  testNotifications(served, { test, examples, people });

  testNotifications(served, {
    test,
    examples,
    // @ts-expect-error an invitation goes to a guest, and there is none
    people: { user: [bob], team: [ops] },
  });

  testNotifications(served, {
    test,
    examples,
    // @ts-expect-error a language that this app does not have
    people: { ...people, user: [{ ...bob, locale: "fr" }] },
  });

  return [all, forgotten, empty, old, unloaded, half, mixed, wrong];
};
