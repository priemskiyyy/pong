const core = "packages/core/src";
const bridge = "packages/adapters/opentelemetry/src";
const law = "laws/tracing";
const spans = "adapters/opentelemetry/src/conformance";
const effect = "adapters/opentelemetry/src/effect";

/** What somebody can get wrong while they follow a message from a request to a provider. `noticed` lists the tests that have to see it. */
export const mutations = [
  {
    bug: "Tracing: a tracer that lets a request go twice sends it twice",
    file: `${core}/engine/tracing/sendOnce.ts`,
    before: "    const sending = state.sending ?? send();",
    after: "    const sending = send();",
    noticed: [law],
  },
  {
    bug: "Tracing: a request waits until the tracer lets it go, which can be never",
    file: `${core}/engine/tracing/follow.ts`,
    before: `  watch().catch((error: unknown) => reportLost(tracer.name, error));

  return release();`,
    after: `  return watch()
    .catch((error: unknown) => reportLost(tracer.name, error))
    .then(release);`,
    noticed: [law],
  },
  {
    bug: "Tracing: a tracer breaks, and nobody hears it",
    file: `${core}/engine/tracing/follow.ts`,
    before: "reportLost(tracer.name, error)",
    after: "error",
    noticed: [law],
  },
  {
    bug: "Tracing: a tracer that cannot say where it is stops the send",
    file: `${core}/engine/tracing/readTrace.ts`,
    before: `    reportLost(tracer.name, error);

    return null;`,
    after: "    throw error;",
    noticed: [law],
  },
  {
    bug: "Tracing: whatever a tracer says goes into the store, also what no store can write",
    file: `${core}/engine/tracing/readTrace.ts`,
    before: "if (trace === null || !TRACE.test(trace)) {",
    after: "if (trace === null) {",
    noticed: [law],
  },
  {
    bug: "Tracing: a message forgets the request that sent it",
    file: `${core}/engine/sending/sendToPerson.ts`,
    before: "    trace,\n  });",
    after: "    trace: null,\n  });",
    noticed: [law, spans, effect],
  },
  {
    bug: "Tracing: a group speaks for its oldest message",
    file: `${core}/engine/delivering/writeRequest.ts`,
    before: "        .reverse(),",
    after: "        .slice(),",
    noticed: [law, spans],
  },
  {
    bug: "Tracing: nobody knows if it arrived, and the tracer hears that it did",
    file: `${core}/engine/tracing/follow.ts`,
    before: `    return "unknown";`,
    after: `    return "submitted";`,
    noticed: [law, spans],
  },
  {
    bug: "Tracing: two tracers write over each other",
    file: `${core}/engine/setup/readSetup.ts`,
    before: "if (one !== undefined && two !== undefined) {",
    after: "if (one === undefined && two !== undefined) {",
    noticed: [law],
  },
  {
    bug: "Tracing: a plan is followed like something that left",
    file: `${core}/engine/planning/openWorld.ts`,
    before: "          after: null,\n          tracing: null,\n        })),",
    after: "          after: null,\n        })),",
    noticed: [law],
  },
  {
    bug: "OpenTelemetry: whoever runs the worker is the parent of everything it delivers",
    file: `${bridge}/following/startDelivery.ts`,
    before: "      ? api.ROOT_CONTEXT\n",
    after: "      ? api.context.active()\n",
    noticed: [spans],
  },
  {
    bug: "OpenTelemetry: a batch belongs to whoever runs the worker",
    file: `${bridge}/following/startBatch.ts`,
    before: "    api.ROOT_CONTEXT,",
    after: "    api.context.active(),",
    noticed: [spans],
  },
  {
    bug: "OpenTelemetry: the call to the provider is outside of the span",
    file: `${bridge}/following/follow.ts`,
    before: "    api.trace.setSpan(api.ROOT_CONTEXT, outer),",
    after: "    api.ROOT_CONTEXT,",
    noticed: [spans],
  },
  {
    bug: "OpenTelemetry: the call for a whole batch is in the trace of one of them",
    file: `${bridge}/following/follow.ts`,
    before: "const outer = together ?? first;",
    after: "const outer = first ?? together;",
    noticed: [spans],
  },
  {
    bug: "OpenTelemetry: nobody can find the batch that a delivery was in",
    file: `${bridge}/following/follow.ts`,
    before: "together === null ? [] : [{ context: together.spanContext() }]",
    after: "[]",
    noticed: [spans],
  },
  {
    bug: "OpenTelemetry: the span of a batch never ends",
    file: `${bridge}/following/follow.ts`,
    before: "  together?.end();\n",
    after: "",
    noticed: [spans],
  },
  {
    bug: "OpenTelemetry: a group names one request several times",
    file: `${bridge}/following/startDelivery.ts`,
    before: "if (trace === null || trace === parent) {",
    after: "if (trace === null) {",
    noticed: [spans],
  },
  {
    bug: "OpenTelemetry: a trace that nobody samples is sampled again at the delivery",
    file: `${bridge}/toSpanContext.ts`,
    before: "    traceFlags: parseInt(flags, 16),",
    after: "    traceFlags: 1,",
    noticed: [spans],
  },
  {
    bug: "OpenTelemetry: a busy provider is an error",
    file: `${bridge}/following/endDelivery.ts`,
    before: 'if (reply === "rejected" || reply === "unknown") {',
    after: 'if (reply !== "submitted") {',
    noticed: [spans],
  },
  {
    bug: "OpenTelemetry: a doubt looks like a success",
    file: `${bridge}/following/endDelivery.ts`,
    before: 'if (reply === "rejected" || reply === "unknown") {',
    after: 'if (reply === "rejected") {',
    noticed: [spans],
  },
  {
    bug: "Tracing: a batch that goes out again says that it is new",
    file: `${core}/engine/batching/requestBatch.ts`,
    before: "doubt === null ? delivery.tries : sealed.tries",
    after: "doubt === null || sealed ? delivery.tries : 0",
    noticed: [law],
  },
  {
    bug: "Tracing: a message with a new time belongs to a request that is over",
    file: `${core}/engine/sending/move.ts`,
    before: "{ data, group, trace }",
    after: "{ data, group }",
    noticed: [law],
  },
  {
    bug: "Tracing: a message that somebody tried again belongs to the first request",
    file: `${core}/engine/sending/resend.ts`,
    before: "{ data, group, trace }",
    after: "{ data, group }",
    noticed: [law],
  },
];
