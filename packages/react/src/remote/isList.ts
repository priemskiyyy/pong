/** As `Array.isArray`, which says `any[]` of something unknown. */
export const isList = (value: unknown): value is unknown[] =>
  Array.isArray(value);
