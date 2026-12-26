export type ChannelsOf<App> = App extends {
  "~pong": { types?: { channels: infer Channels } | undefined };
}
  ? Channels
  : never;
