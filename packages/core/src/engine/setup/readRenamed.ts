import { refuse } from "src/engine/setup/refuse";

/** Each old name with the one of today, the latest one first. Something can be renamed twice: from a to b, and later from b to c. */
export const readRenamed = (
  renamed: { [old: string]: string },
  names: Set<string>,
) => {
  const found: { old: string; name: string; distance: number }[] = [];

  // Whoever renames something again adds a line at the end.
  for (const old of Object.keys(renamed).reverse()) {
    if (names.has(old)) {
      refuse(`${old} is renamed, and still served`);
    }

    const passed = new Set<string>();
    let name = old;

    while (renamed[name] !== undefined && !passed.has(name)) {
      passed.add(name);
      name = renamed[name] ?? name;
    }

    if (!names.has(name)) {
      refuse(`${old} is renamed to ${name}, and nobody serves that`);
    }

    found.push({ old, name, distance: passed.size });
  }

  found.sort((one, other) => one.distance - other.distance);

  return new Map(found.map(({ old, name }) => [old, name]));
};
