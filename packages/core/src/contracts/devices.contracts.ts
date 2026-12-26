import { base } from "src/contracts/base.fixture";
import { literal } from "src/contracts/literal.fixture";
import { channels } from "src/sample/channels";
import type { UserId } from "src/sample/ids/UserId";
import { channel, Pong } from "src/index";
import type { DeadAddress } from "src/index";
import type { Answer } from "src/types/Answer";
import type { Recipient } from "src/types/Recipient";
import { expectTypeOf } from "vitest";
import { z } from "zod";

const person = { locale: "en", zone: "UTC" };
const phone = { token: "one" };

const pager = literal({
  content: ({ title }: { title: string }) => ({ title }),
  send: async (): Promise<Answer> => ({ status: "submitted" }),
});

export const verifyDevices = () => {
  // One address, a list of them, and none.
  new Pong({
    ...base,
    people: {
      user: async (ids: UserId[]) =>
        ids.map((id) => ({ ...person, id, addresses: { push: phone } })),
    },
    plugins: [],
  });

  new Pong({
    ...base,
    people: {
      user: async (ids: UserId[]) =>
        ids.map((id) => ({
          ...person,
          id,
          addresses: { push: [phone, phone] },
          gone: async (dead: DeadAddress<typeof channels>) => {
            expectTypeOf(dead.to).toEqualTypeOf<Recipient>();

            if (dead.channel === "push") {
              expectTypeOf(dead.address).toEqualTypeOf<{ token: string }>();
            }
          },
        })),
    },
    plugins: [],
  });

  new Pong({
    ...base,
    people: {
      // @ts-expect-error one of the phones is a number
      user: async (ids: UserId[]) =>
        ids.map((id) => ({
          ...person,
          id,
          addresses: { push: [phone, { token: 1 }] },
        })),
    },
    plugins: [],
  });

  new Pong({
    ...base,
    people: {
      // @ts-expect-error dead emails would arrive here, too
      user: async (ids: UserId[]) =>
        ids.map((id) => ({
          ...person,
          id,
          addresses: { push: phone },
          gone: ({ address }: { address: { token: string } }) => address.token,
        })),
    },
    plugins: [],
  });

  // Which channel it is says what the address is.
  const handleGone = ({ channel, address }: DeadAddress<typeof channels>) => {
    if (channel === "push") {
      return address.token;
    }

    // @ts-expect-error an email has no token
    return address.token;
  };

  const tokens = channel({ ...pager, address: z.array(z.string()) });

  new Pong({
    ...base,
    channels: { tokens },
    people: {
      // @ts-expect-error this channel would get all phones in one address, and then nobody knows which one is dead
      user: async (ids: UserId[]) =>
        ids.map((id) => ({ ...person, id, addresses: { tokens: ["one"] } })),
    },
    plugins: [],
  });

  return handleGone;
};
