/** What the hooks need to know of an app, and only the types know it. */
export type OpenApp = {
  "~pong": {
    types?:
      { features: unknown; recipients: unknown; unlocked: unknown } | undefined;
  };
};
