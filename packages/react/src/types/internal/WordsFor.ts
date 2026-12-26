/** One title for each channel, and one for each notification. */
export type WordsFor<Settings> = Settings extends {
  all: infer All;
  each: infer Each;
}
  ? {
      all: { [Channel in keyof All]: string };
      each: {
        [Feature in keyof Each]: { [Name in keyof Each[Feature]]: string };
      };
    }
  : never;
