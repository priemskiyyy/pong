import type { Entry } from "src/store/Entry";

/** Committed rows by their id, and by the groups that they belong to. */
export class Table<Row> {
  #entries = new Map<string, Entry<Row>>();
  #groups = new Map<string, Set<string>>();

  toGroups;

  constructor(toGroups: (row: Row) => string[]) {
    this.toGroups = toGroups;
  }

  read = (id: string) => this.#entries.get(id) ?? null;

  list = (group: string) =>
    [...(this.#groups.get(group) ?? [])].flatMap(
      (id): [string, Entry<Row>][] => {
        const entry = this.#entries.get(id);

        if (entry === undefined) {
          return [];
        }

        return [[id, entry]];
      },
    );

  write = (id: string, entry: Entry<Row>) => {
    this.remove(id);
    this.#entries.set(id, entry);

    for (const group of this.toGroups(entry.row)) {
      const ids = this.#groups.get(group) ?? new Set();

      this.#groups.set(group, ids.add(id));
    }
  };

  remove = (id: string) => {
    const entry = this.#entries.get(id);

    if (entry === undefined) {
      return;
    }

    this.#entries.delete(id);

    for (const group of this.toGroups(entry.row)) {
      const ids = this.#groups.get(group);

      ids?.delete(id);

      if (ids?.size === 0) {
        this.#groups.delete(group);
      }
    }
  };
}
