/** What came of a request for one of its deliveries. `unknown` means that it may have arrived. */
export type TracedReply = "submitted" | "rejected" | "busy" | "unknown";
