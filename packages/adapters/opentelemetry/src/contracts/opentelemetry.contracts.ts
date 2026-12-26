import * as api from "@opentelemetry/api";
import { memory, Pong } from "@priemskiyyy/pong";
import { opentelemetry } from "src/opentelemetry";
import type { OpenTelemetryApi } from "src/types/OpenTelemetryApi";

/** The module itself fits, without a cast. */
export const module: OpenTelemetryApi = api;

export const { serve } = new Pong({
  store: memory(),
  channels: {},
  people: {},
  plugins: [opentelemetry({ api })],
  mode: "live",
});

// @ts-expect-error the whole module is needed, and not one tracer
opentelemetry({ api: api.trace.getTracer("app") });

// @ts-expect-error nobody guesses where the module is
opentelemetry({});
