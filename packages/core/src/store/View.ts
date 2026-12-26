import type { Entry } from "src/store/Entry";
import { freeze } from "src/store/freeze";
import type { Table } from "src/store/Table";

/** A table as one transaction sees it: what is committed, and on top of it what this transaction has changed. */
export class View<Row> {
  #table;
  #takePlace;
  #changes = new Map<string, Entry<Row> | null>();

  constructor(table: Table<Row>, takePlace: () => number) {
    this.#table = table;
    this.#takePlace = takePlace;
  }

  read = (id: string) => this.#entry(id)?.row ?? null;

  /** Those that exist, in the order of inserting. */
  pick = (ids: string[]) =>
    [...new Set(ids)]
      .flatMap((id) => this.#entry(id) ?? [])
      .sort((one, other) => one.place - other.place)
      .map(({ row }) => row);

  /** What belongs to any of these groups, in the order of inserting. */
  list = (...groups: string[]) =>
    [...this.#find(groups).values()]
      .sort((one, other) => one.place - other.place)
      .map(({ row }) => row);

  write = (id: string, row: Row) => {
    const place = this.#entry(id)?.place ?? this.#takePlace();

    this.#changes.set(id, { place, row: freeze(structuredClone(row)) });
  };

  remove = (id: string) => {
    this.#changes.set(id, null);
  };

  clear = (group: string) => {
    for (const id of this.#find([group]).keys()) {
      this.remove(id);
    }
  };

  commit = () => {
    for (const [id, entry] of this.#changes) {
      if (entry === null) {
        this.#table.remove(id);
      } else {
        this.#table.write(id, entry);
      }
    }
  };

  #find = (groups: string[]) => {
    const found = new Map(groups.flatMap(this.#table.list));

    for (const [id, entry] of this.#changes) {
      found.delete(id);

      if (
        entry !== null &&
        this.#table.toGroups(entry.row).some((group) => groups.includes(group))
      ) {
        found.set(id, entry);
      }
    }

    return found;
  };

  #entry = (id: string) => {
    const changed = this.#changes.get(id);

    if (changed === undefined) {
      return this.#table.read(id);
    }

    return changed;
  };
}
