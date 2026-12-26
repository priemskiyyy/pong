/** What the provider was asked to send. */
export type ProviderRequest = {
  id: string;
  at: number;
  answer: "open" | "submitted" | "busy" | "lost";
};
