import * as api from "@opentelemetry/api";
import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
import {
  InMemorySpanExporter,
  SimpleSpanProcessor,
  TracerProvider,
} from "@opentelemetry/sdk-trace";
import { channel, link, memory, Pong } from "@priemskiyyy/pong";
import { opentelemetry } from "@priemskiyyy/pong-opentelemetry";
import { z } from "zod";

// The same for somebody who follows a request to the provider. The API is one module for the whole process, however it was imported.

const exporter = new InMemorySpanExporter();

api.trace.setGlobalTracerProvider(
  new TracerProvider({
    spanProcessors: [new SimpleSpanProcessor({ exporter })],
  }),
);
api.context.setGlobalContextManager(
  new AsyncLocalStorageContextManager().enable(),
);

const pong = new Pong({
  store: memory(),
  channels: {
    post: channel({
      address: z.string(),
      content: ({ title }) => ({ title }),
      send: async () => ({ status: "submitted" }),
    }),
  },
  people: {
    user: async (ids: string[]) =>
      ids.map((id) => ({
        id,
        locale: "en",
        zone: "Europe/Berlin",
        addresses: { post: id },
      })),
  },
  plugins: [opentelemetry({ api })],
  mode: "live",
});

const paid = pong.notification({
  kind: "activity",
  to: "user",
  data: {},
  access: "everyone",
  channels: { post: "now" },
  content: () => ({
    title: "Order 7 is paid",
    text: "",
    opens: link("https://acme.example"),
  }),
});

const { notify, worker } = pong.serve({ shop: { paid } });

await api.trace
  .getTracer("app")
  .startActiveSpan("POST /pay", async (request) => {
    await notify.shop.paid({ to: { id: "bob" } }, { tx: "none" });
    request.end();
  });

await worker.run();

const spans = exporter.getFinishedSpans();
const traces = new Set(spans.map((span) => span.spanContext().traceId));

console.log(
  JSON.stringify({ spans: spans.map(({ name }) => name), traces: traces.size }),
);
