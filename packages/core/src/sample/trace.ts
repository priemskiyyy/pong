const tracked: { name: string; properties: { name: string } }[] = [];

/** Analytics that only remembers what it was told. */
export const trace = {
  tracked,
  track: (name: string, properties: { name: string }) => {
    tracked.push({ name, properties });
  },
};
