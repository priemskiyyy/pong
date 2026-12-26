import type { Observation } from "@tanstack/oracles";
import { changeFirst } from "src/oracles/histories/changeFirst";
import { ProviderRequest } from "src/oracles/types/ProviderRequest";

/** A trace in which a provider got something else. */
export const changeRequests = (
  trace: Iterable<Observation>,
  change: (request: ProviderRequest) => ProviderRequest[] | null,
) => changeFirst(trace, "request", ProviderRequest, change);
