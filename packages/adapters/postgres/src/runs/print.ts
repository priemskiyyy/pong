/** The result of a run is what it prints. */
export const print = (text: string) => {
  process.stdout.write(`${text}\n`);
};
