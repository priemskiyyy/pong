/** Carries the services that something needs, so that a missing one is a type error where the worker starts. */
export type Needs<Services = unknown> = {
  "~needs": { types?: { services: Services } | undefined };
};
