import { Effect, Layer, Schema } from "effect";
import { entity, Pong, PongStore } from "src/effect";
import { Directory } from "src/effect/laws/Directory.fixture";
import type { Missing } from "src/effect/laws/Missing.fixture";
import { Rooms } from "src/effect/laws/Rooms.fixture";
import { Words } from "src/effect/laws/Words.fixture";
import { channel, consent, link, preferences } from "src/index";
import type { Answer } from "src/types/Answer";
import type { Development } from "src/types/Development";
import type { Permission } from "src/types/internal/Permission";
import type { Outgoing } from "src/types/Outgoing";
import type { Plugin } from "src/types/Plugin";
import { z } from "zod";

/** Only written down, for the screen of the app. */
const inbox = channel({
  address: z.string(),
  content: ({ title, text, link }) => ({ title, text, link }),
  send: async () => ({ status: "submitted" }),
  silent: true,
  inbox: true,
});

type Answers = {
  people: { id: string; name: string }[];
  rooms: { id: string; name: string }[];
  mayRead: Permission;
  isOpen: boolean;
  /** What the provider of `post` answers. */
  post: Answer<"webhook">;
  /** What the provider of `post` does before that. */
  meanwhile: () => Promise<void>;
  /** What the directory does before it answers. */
  before: Effect.Effect<void, Missing>;
};

const taken: Answer<"webhook"> = { status: "submitted", id: "post-1" };

const createPost = (answer: () => Promise<Answer<"webhook">>) => {
  const received: Outgoing<string, { title: string }>[] = [];

  const post = channel({
    address: z.string(),
    confirms: "webhook",
    content: ({ title }) => ({ title }),
    send: async (message) => {
      received.push(message);

      return answer();
    },
  });

  return { post, received };
};

/** A new house for every test: what its services say, and what its channels took. */
export const createHouse = ({
  mode = "live",
  plugins = [],
}: { mode?: "live" | Development; plugins?: Plugin<"mine", never>[] } = {}) => {
  const answers: Answers = {
    people: [
      { id: "bob", name: "Bob" },
      { id: "ann", name: "Ann" },
    ],
    rooms: [{ id: "design", name: "Design" }],
    mayRead: true,
    isOpen: true,
    post: taken,
    meanwhile: async () => {},
    before: Effect.void,
  };

  const asked: string[] = [];
  const removed: string[] = [];

  const answer = <Value>(question: string, read: () => Value) =>
    Effect.sync(() => {
      asked.push(question);

      return read();
    });

  const services = Layer.mergeAll(
    Layer.succeed(Directory, {
      find: (ids) =>
        answer("people", () =>
          answers.people.filter(({ id }) => ids.includes(id)),
        ).pipe(Effect.tap(() => answers.before)),
      remove: (address) =>
        Effect.sync(() => {
          removed.push(address);
        }),
    }),
    Layer.succeed(Rooms, {
      find: (ids) =>
        answer("rooms", () =>
          answers.rooms.filter(({ id }) => ids.includes(id)),
        ),
      mayRead: () => answer("access", () => answers.mayRead),
      isOpen: () => answer("relevant", () => answers.isOpen),
    }),
    Layer.succeed(Words, {
      greet: (name) => answer("words", () => `Hello ${name}`),
    }),
  );

  const { post, received } = createPost(async () => {
    await answers.meanwhile();

    return answers.post;
  });

  const { post: letter, received: letters } = createPost(async () => ({
    status: "submitted",
    id: "letter-1",
  }));

  const pong = new Pong({
    channels: { post, letter, inbox },
    people: {
      user: Effect.fn("people.user")(function* (ids: string[]) {
        const directory = yield* Directory;
        const found = yield* directory.find(ids);

        return found.map((person) => ({
          ...person,
          locale: "en",
          zone: "Europe/Berlin",
          addresses: {
            post: person.id,
            letter: `${person.id} at home`,
            inbox: person.id,
          },
          gone: ({ address }: { address: string }) => directory.remove(address),
        }));
      }),
    },
    plugins: [
      preferences(),
      consent({ url: "https://acme.example/stop" }),
      ...plugins,
    ],
    mode,
  });

  const room = entity({
    id: Schema.String,
    load: (ids) => Rooms.use((rooms) => rooms.find(ids)),
  });

  const invited = pong.notification({
    kind: "activity",
    to: "user",
    data: { room },
    access: ({ to, room }) =>
      Rooms.use((rooms) => rooms.mayRead(to.id, room.id)),
    relevant: ({ room }) => Rooms.use((rooms) => rooms.isOpen(room.id)),
    channels: {
      post: {
        content: ({ to, room }) =>
          Words.use((words) => words.greet(`${to.name}, ${room.name}`)).pipe(
            Effect.map((title) => ({ title })),
          ),
      },
    },
    content: ({ room }) => ({
      title: room.name,
      text: "",
      opens: link("https://acme.example"),
    }),
  });

  /** Asks nobody but the directory. */
  const reminder = pong.notification({
    kind: "activity",
    to: "user",
    data: { day: Schema.String },
    access: "everyone",
    channels: { post: "now", letter: { after: "1h", unless: "seen" } },
    content: ({ day }) => ({
      title: `Remember ${day}`,
      text: "",
      opens: link("https://acme.example"),
    }),
  });

  const offer = pong.notification({
    kind: "news",
    to: "user",
    data: { month: Schema.String },
    access: "everyone",
    channels: { post: "now", inbox: "now" },
    content: ({ month }) => ({
      title: `New in ${month}`,
      text: "",
      opens: link("https://acme.example"),
    }),
  });

  const code = pong.notification({
    kind: "urgent",
    to: "user",
    data: { digits: Schema.String },
    access: "everyone",
    channels: { post: "now" },
    content: ({ digits }) => ({
      title: `Your code is ${digits}`,
      text: "",
      opens: link("https://acme.example"),
    }),
  });

  class Notify extends pong.Service<Notify>()("Notify", {
    rooms: { invited },
    days: { reminder },
    news: { offer },
    door: { code },
  }) {}

  return {
    Notify,
    answers,
    asked,
    removed,
    received,
    letters,
    services,
    /** Everything there is, and one store that sending and the worker share. */
    layer: Notify.layer.pipe(
      Layer.provideMerge(Layer.merge(PongStore.memory, services)),
    ),
  };
};
