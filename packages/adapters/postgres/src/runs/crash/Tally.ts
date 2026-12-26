/** How often something was said. */
export class Tally {
  #counts = new Map<string, number>();

  add = (text: string) => {
    this.#counts.set(text, (this.#counts.get(text) ?? 0) + 1);
  };

  isEmpty = () => this.#counts.size === 0;

  list = () => [...this.#counts.keys()];

  print = () =>
    [...this.#counts]
      .sort(([first], [second]) => first.localeCompare(second))
      .map(([text, count]) => `${`${count}`.padStart(8)} ${text}`)
      .join("\n");
}
