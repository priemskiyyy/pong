/** What a provider does instead of taking a message. After the last two, nobody knows if it did. */
export type ProviderTrouble =
  "refused" | "address-gone" | "unwanted" | "busy" | "timeout" | "crash";
