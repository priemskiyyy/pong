import { HeldClock } from "src/engine/time/HeldClock";
import { MINUTE } from "src/engine/time/MINUTE";
import { assertUnreachable } from "src/engine/values/assertUnreachable";
import { createPeople } from "src/oracles/app/createPeople";
import { createProvider } from "src/oracles/app/createProvider";
import { listOutcomes } from "src/oracles/app/listOutcomes";
import { speakAbout } from "src/oracles/app/speakAbout";
import { startApp } from "src/oracles/app/startApp";
import { listLetters } from "src/oracles/listLetters";
import { START } from "src/oracles/START";
import type { AppState } from "src/oracles/types/AppState";
import type { ChannelName } from "src/oracles/types/ChannelName";
import type { HistoryEvent } from "src/oracles/types/HistoryEvent";
import type { ProviderRequest } from "src/oracles/types/ProviderRequest";
import type { Variant } from "src/oracles/types/Variant";

/** Lives through a whole history with the real Pong, and writes down what the providers, the app and `explain()` got to see. */
const live = async (
  events: HistoryEvent[],
  observe: (checkpoint: string, value: unknown) => void,
  variant: Variant,
) => {
  const clock = new HeldClock(new Date(START));
  const people = createPeople();

  const state: AppState = {
    left: new Set(),
    deleted: new Set(),
    isBroken: false,
  };

  const requests: ProviderRequest[] = [];
  const keys: string[] = [];
  let current = 0;

  const toMinute = (time: number) => (time - START) / MINUTE;

  const startProvider = (channel: ChannelName) =>
    createProvider(channel, ({ key, expires, ...asked }) => {
      if (!keys.includes(key)) {
        keys.push(key);
      }

      const request: ProviderRequest = {
        ...asked,
        // The real one holds a random id, and the same history has to look the same every time.
        key: `key ${keys.indexOf(key) + 1}`,
        number: requests.length + 1,
        event: current,
        time: toMinute(clock.now()),
        expires: toMinute(expires.getTime()),
      };

      requests.push(request);
      observe("request", request);

      return request;
    });

  const providers = {
    push: startProvider("push"),
    email: startProvider("email"),
    sms: startProvider("sms"),
  };

  const { before, after } = startApp(
    {
      people,
      variant,
      send: {
        push: providers.push.send,
        email: providers.email.send,
        sms: providers.sms.send,
      },
    },
    { state, clock },
  );

  let world: typeof before | typeof after = before;

  /** The provider tells something about a message that it took for this letter. */
  const confirm = async ({
    letter,
    channel,
    status,
    isOld,
  }: Extract<HistoryEvent, { type: "confirmed" }>) => {
    const taken = requests.filter(
      ({ to, notification, ids, answer, ...one }) =>
        one.channel === channel &&
        notification === letter.notification &&
        to === letter.person &&
        ids.includes(letter.id) &&
        answer === "submitted",
    );

    const request = taken.at(isOld ? 0 : -1);

    if (request === undefined) {
      return;
    }

    const { number } = request;

    observe("confirmed", { event: current, request: number, status });
    await world.confirm[channel]({ id: `${number}` }, { status });
  };

  const prefer = async ({
    person,
    notification,
    channel,
    isWanted,
  }: Extract<HistoryEvent, { type: "prefer" }>) => {
    const to = { id: person };

    if (notification === "reminder") {
      await world.notify.reminder.prefer({ to, channels: { push: isWanted } });

      return;
    }

    const channels =
      channel === "email" ? { email: isWanted } : { push: isWanted };

    await world.notify[notification].prefer({ to, channels });
  };

  const happen = async (event: HistoryEvent) => {
    if (event.type === "pass") {
      await world.advance(`${event.minutes}m`);

      return;
    }

    if (event.type === "sent") {
      const { letter, only, planned, title } = event;

      const { status } = await speakAbout(world, letter).send({
        only,
        planned: planned === null ? null : new Date(START + planned * MINUTE),
        title,
      });

      observe("answer", { event: current, status });

      return;
    }

    if (event.type === "seen") {
      await speakAbout(world, event.letter).seen();

      return;
    }

    if (event.type === "cancelled") {
      await speakAbout(world, event.letter).cancel();

      return;
    }

    if (event.type === "confirmed") {
      await confirm(event);

      return;
    }

    if (event.type === "prefer") {
      await prefer(event);

      return;
    }

    if (event.type === "switch") {
      const { person, channel, isOn } = event;

      await world.person({ user: { id: person } }).prefer({ [channel]: isOn });

      return;
    }

    if (event.type === "address") {
      const { person, channel, address } = event;

      people[person].addresses[channel] =
        address === null ? null : `${person} ${address}`;

      return;
    }

    if (event.type === "member") {
      const { person, room, isMember } = event;

      if (isMember) {
        state.left.delete(`${person} ${room}`);
      } else {
        state.left.add(`${person} ${room}`);
      }

      return;
    }

    if (event.type === "deleted") {
      state.deleted.add(event.id);

      return;
    }

    if (event.type === "broken") {
      state.isBroken = event.isBroken;

      return;
    }

    if (event.type === "trouble") {
      providers[event.channel].troubles.push(event.trouble);

      return;
    }

    if (event.type === "renamed") {
      world = after;

      return;
    }

    return assertUnreachable(event);
  };

  for (const [index, event] of events.entries()) {
    current = index;
    await happen(event);
  }

  for (const letter of listLetters(events)) {
    const { notification, person, id } = letter;
    const found = await speakAbout(world, letter).explain();

    for (const last of listOutcomes(found)) {
      observe("outcome", { notification, person, id, ...last });
    }
  }
};

/** The same, but an error is something that everybody got to see, too. */
export const driveHistory = async (
  events: HistoryEvent[],
  observe: (checkpoint: string, value: unknown) => void,
  variant: Variant = "plain",
) => {
  try {
    await live(events, observe, variant);
  } catch (error) {
    observe("threw", `${error}`);
  }
};
