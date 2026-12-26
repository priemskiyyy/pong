import { base } from "src/contracts/base.fixture";
import type { Phone } from "src/sample/ids/Phone";
import type { UserId } from "src/sample/ids/UserId";
import { memory, Pong } from "src/index";
import type { Store } from "src/types/Store";

declare const phone: Phone | undefined;

const person = { locale: "en", zone: "UTC" };

export const verifySetup = () => {
  // No phone is an answer too, whether a database says null or undefined.
  new Pong({
    ...base,
    people: {
      user: async (ids: UserId[]) =>
        ids.map((id) => ({ ...person, id, addresses: { sms: phone } })),
    },
    plugins: [],
  });

  new Pong({
    ...base,
    people: {
      // @ts-expect-error a phone number where the email belongs
      user: async (ids: UserId[]) =>
        ids.map((id) => ({ ...person, id, addresses: { email: phone } })),
    },
    plugins: [],
  });

  new Pong({
    ...base,
    people: {
      // @ts-expect-error what is an id? nobody said, so nobody could send
      user: async (ids) =>
        ids.map((id) => ({ ...person, id, addresses: { sms: null } })),
    },
    plugins: [],
  });

  // @ts-expect-error a store of what? every `tx` would do, also none
  const store: Store = memory();

  return store;
};
