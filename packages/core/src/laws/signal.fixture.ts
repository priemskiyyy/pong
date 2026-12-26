/** Something that a test waits for, and gives when it wants. */
export const createSignal = () => {
  let give = () => {};

  const given = new Promise<void>((resolve) => {
    give = resolve;
  });

  return { given, give: () => give() };
};
