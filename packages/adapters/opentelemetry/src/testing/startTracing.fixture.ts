import * as api from "@opentelemetry/api";
import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
import {
  InMemorySpanExporter,
  SimpleSpanProcessor,
  TracerProvider,
} from "@opentelemetry/sdk-trace";
import type { ReadableSpan, Sampler } from "@opentelemetry/sdk-trace";

/** The real SDK, as an app starts it, and every span that ended. */
export const startTracing = ({ sampler }: { sampler?: Sampler } = {}) => {
  const exporter = new InMemorySpanExporter();

  const provider = new TracerProvider({
    ...(sampler !== undefined && { sampler }),
    spanProcessors: [new SimpleSpanProcessor({ exporter })],
  });

  api.trace.setGlobalTracerProvider(provider);
  api.context.setGlobalContextManager(
    new AsyncLocalStorageContextManager().enable(),
  );

  const tracer = api.trace.getTracer("app");

  /** A request of the app, with its own span. */
  const request = <Value>(name: string, handle: () => Promise<Value>) =>
    tracer.startActiveSpan(name, { root: true }, async (span) => {
      try {
        return await handle();
      } finally {
        span.end();
      }
    });

  const read = () => exporter.getFinishedSpans();

  const find = (name: string): ReadableSpan => {
    const [span, ...others] = read().filter((one) => one.name === name);

    if (span === undefined || others.length > 0) {
      const names = read().map((one) => one.name);

      throw new Error(`One span "${name}" was expected in ${names.join(", ")}`);
    }

    return span;
  };

  const stop = async () => {
    await provider.shutdown();
    api.trace.disable();
    api.context.disable();
  };

  return { request, read, find, stop };
};
