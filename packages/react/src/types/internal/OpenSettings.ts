/** Switches of any app. */
export type OpenSettings = {
  all: { [channel: string]: boolean };
  each: {
    [feature: string]: { [name: string]: { [channel: string]: boolean } };
  };
};
