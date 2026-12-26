import type { ProviderRequest } from "src/oracles/types/ProviderRequest";

/** Nobody heard back. It may have arrived. */
export const isDoubt = ({ answer }: ProviderRequest) =>
  answer === "timeout" || answer === "crash";
