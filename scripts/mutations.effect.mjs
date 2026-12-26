const effect = "packages/core/src/effect";
const engine = "packages/core/src/engine";
const asking = "effect/laws/asking";
const handles = "effect/laws/handles";
const people = "effect/laws/people";
const races = "effect/races";
const schemas = "effect/laws/schemas";
const serving = "effect/laws/serving";
const waiting = "effect/laws/waiting";
const working = "effect/laws/working";

/** What the Effect entry can get wrong on top of the engine. `noticed` lists the tests that have to see it, and `effect/races` is the run of tear with the fibers of Effect. */
export const mutations = [
  {
    bug: "effect: an answer that is an Effect is taken for the answer",
    file: `${effect}/running/openEngine.ts`,
    before: "if (isEffect(answer)) {",
    after: "if (isEffect(answer) && answer === null) {",
    noticed: [asking, people],
  },
  {
    bug: "effect: the clock is the one of the computer",
    file: `${effect}/running/openEngine.ts`,
    before: "(() => clock.currentTimeMillisUnsafe())",
    after: "(() => Date.now() + 0 * clock.currentTimeMillisUnsafe())",
    noticed: [waiting],
  },
  {
    bug: "effect: whoever sends and the worker have a page each",
    file: `${effect}/serving/createStatics.ts`,
    before: "bases.get(store) ?? createBase(outline, store)",
    after: "createBase(outline, store)",
    noticed: [serving],
  },
  {
    bug: "effect: a send is not in the transaction around it",
    file: `${effect}/running/openEngine.ts`,
    before: "store: openStore(store, caller)",
    after: "store: openStore(store, { ...caller, services: Context.empty() })",
    noticed: [races],
  },
  {
    bug: "effect: an interrupted call goes on",
    file: `${effect}/running/callEngine.ts`,
    before: "run(effect, { signal })",
    after: "run(effect, { signal: signal.aborted ? signal : undefined })",
    noticed: [working],
  },
  {
    bug: "effect: whoever is interrupted does not wait for what is on its way",
    file: `${effect}/running/waitFor.ts`,
    before: "return ended;",
    after: "return Promise.resolve();",
    noticed: [working, races],
  },
  {
    bug: "effect: a worker stops in the middle",
    file: `${effect}/serving/createWorkerLayer.ts`,
    before: "({ stop }) => Effect.promise(stop)",
    after: "({ stop }) => Effect.sync(() => void stop())",
    noticed: [working, races],
  },
  {
    bug: "effect: a worker that cannot start says nothing",
    file: `${effect}/serving/createWorkerLayer.ts`,
    before: "return toFailure(started.error);",
    after: "return Effect.succeed({ stop: async () => {} });",
    noticed: [working],
  },
  {
    bug: "effect: a round that was interrupted takes more",
    file: `${effect}/serving/runDue.ts`,
    before: "{ signal })",
    after:
      "{ signal: signal.aborted ? signal : new AbortController().signal })",
    noticed: [working],
  },
  {
    bug: "effect: a service that never answers holds its place for ever",
    file: `${effect}/running/openEngine.ts`,
    before: "caller.run(Effect.timeout(answer, environment.patience))",
    after: "caller.run(answer)",
    noticed: [working],
  },
  {
    bug: "effect: a request that never ends holds its place for ever",
    file: `${effect}/serving/createStatics.ts`,
    before: "new Request(request, { signal })",
    after: "new Request(request, signal.aborted ? { signal } : {})",
    noticed: [working],
  },
  {
    bug: "effect: a plugin of the core that answers with an Effect does nothing, and nobody hears of it",
    file: `${effect}/running/createListening.ts`,
    before: "if (isEffect(given)) {",
    after: "if (isEffect(given) && answer === null) {",
    noticed: [working],
  },
  {
    bug: "effect plugin: nobody runs what it answers after an event",
    file: `${effect}/running/createListening.ts`,
    before: 'return run(Effect.timeout(given["~told"], patience));',
    after: "return null;",
    noticed: [working],
  },
  {
    bug: "effect plugin: one that never ends holds a worker for ever",
    file: `${effect}/running/createListening.ts`,
    before: 'Effect.timeout(given["~told"], patience)',
    after: 'given["~told"]',
    noticed: [working],
  },
  {
    bug: "effect plugin: it is interrupted with whoever sends",
    file: `${effect}/running/callEngine.ts`,
    before:
      "          Effect.runPromiseWith(Context.merge(around, outside)),\n",
    after:
      "          (effect) => Effect.runPromiseWith(Context.merge(around, outside))(effect, { signal }),\n",
    noticed: [working],
  },
  {
    bug: "effect plugin: a send does not know what it needs",
    file: `${effect}/running/callEngine.ts`,
    before: "Context.merge(around, outside)",
    after: "outside",
    noticed: [working],
  },
  {
    bug: "effect plugin: it writes in the transaction of whoever sends",
    file: `${effect}/running/callEngine.ts`,
    before: "    base.store.outside(Effect.context<never>()),\n",
    after: "    Effect.context<never>(),\n",
    noticed: [working],
  },
  {
    bug: "effect plugin: it writes in a transaction that was around the layer, and is long over",
    file: `${effect}/serving/createStatics.ts`,
    before: `        base.store.outside(
          Effect.contextWith((services: Context.Context<never>) =>
            Effect.succeed(createEffectNotify(base, services)),
          ),
        ),
`,
    after: `          Effect.contextWith((services: Context.Context<never>) =>
            Effect.succeed(createEffectNotify(base, services)),
          ),
`,
    noticed: [working],
  },
  {
    bug: "effect plugin: a Pong of the core takes one, and it does nothing",
    file: "packages/core/src/utils/Pong.ts",
    before: "    refuseEffects(options.plugins);\n",
    after: "",
    noticed: [working],
  },
  {
    bug: "effect plugin: a plan does not run what it decides",
    file: `${engine}/planning/watchFailures.ts`,
    before: "return await settle(before(moment));",
    after: "return await before(moment);",
    noticed: [working],
  },
  {
    bug: "effect plugin: the worker does not run what it decides",
    file: `${engine}/delivering/askPlugins.ts`,
    before: "      await settle(\n",
    after: "      await (async (answer) => answer)(\n",
    noticed: [working],
  },
  {
    bug: "effect: an id that JSON does not know is never found",
    file: `${engine}/values/writeId.ts`,
    before: "toStableJson(toJson(encoded.value))",
    after: "toStableJson(toJson(id))",
    noticed: [schemas],
  },
  {
    bug: "effect: misuse is a defect that nobody can catch",
    file: `${effect}/running/toFailure.ts`,
    before: "if (error instanceof PongError) {",
    after: "if (error instanceof PongError && error.message === error.code) {",
    noticed: [working, schemas],
  },
  {
    bug: "effect: nobody hears what the client of the database said",
    file: `${effect}/running/toFailure.ts`,
    before: "new PongFailure({ code, message, cause })",
    after: "new PongFailure({ code, message, cause: cause && undefined })",
    noticed: [working],
  },
  {
    bug: "effect: a broadcast fails with words of Pong, and not of the audience",
    file: `${effect}/serving/createEffectHandle.ts`,
    before: "Effect.failCause(first ?? cause)",
    after: "Effect.failCause(first === cause ? first : cause)",
    noticed: [handles],
  },
  {
    bug: "effect: an audience that was tried again is still blamed",
    file: `${effect}/serving/createEffectHandle.ts`,
    before: "const causes: Cause.Cause<unknown>[] = [];",
    after: "const causes = (ask.kept ??= []);",
    noticed: [handles],
  },
  {
    bug: "effect: a code can be broadcast",
    file: `${effect}/serving/createEffectHandle.ts`,
    before: 'if (kind === "urgent") {',
    after: 'if (kind === "news" && name === "") {',
    noticed: [handles],
  },
  {
    bug: "effect: a send forgets its time",
    file: `${effect}/serving/createEffectHandle.ts`,
    before: '{ ...options, tx: "none" }',
    after: '{ only: options.only, tx: "none" }',
    noticed: [waiting],
  },
  {
    bug: "effect: the database keeps the date itself",
    file: `${effect}/schemas/adoptSchema.ts`,
    before: 'return { status: "valid", value: exit.value };',
    after: 'return { status: "valid", value: given };',
    noticed: [schemas],
  },
  {
    bug: "effect: a secret is checked as if it were plain",
    file: `${effect}/schemas/adoptField.ts`,
    before: "schema: adoptSchema(name, inside.schema)",
    after: "schema: inside.schema",
    noticed: [schemas],
  },
  {
    bug: "effect: the id of an entity is checked by nobody",
    file: `${effect}/utils/entity.ts`,
    before: 'id: adoptSchema("id", id)',
    after: "id",
    noticed: [schemas],
  },
  {
    bug: "encoding: the database keeps what the caller passed",
    file: `${engine}/sending/readInput.ts`,
    before: "encode(schema, isEntity ? getId(value) : value)",
    after: "encode({}, isEntity ? getId(value) : value)",
    noticed: [schemas],
  },
  {
    bug: "encoding: seen and cancel look for what the caller wrote",
    file: `${engine}/person/readWhich.ts`,
    before: "encode(schema, given)",
    after: "encode({}, given)",
    noticed: [schemas],
  },
  {
    bug: "a list of people that is no list is an empty one",
    file: `${engine}/values/readList.ts`,
    before: "throw new TypeError(`${name} has to return a list`);",
    after: "return [];",
    noticed: ["laws/nonsense"],
  },
  {
    bug: "a send that ends in the middle leaves a message that nobody gets",
    file: `${engine}/sending/sendToPerson.ts`,
    before: `  await spread(sending, { id, person, at, routes });
  // The last thing, because a delivery without its message goes nowhere. An app that commits too early sends all of it, or nothing.
  await transaction.messages.insert({
    id,
    name: names[0],
    person,
    key,
    data,
    group,
    sent: now,
    seen: null,
    trace,
  });`,
    after: `  await transaction.messages.insert({
    id,
    name: names[0],
    person,
    key,
    data,
    group,
    sent: now,
    seen: null,
    trace,
  });
  await spread(sending, { id, person, at, routes });`,
    noticed: [races],
  },
];
