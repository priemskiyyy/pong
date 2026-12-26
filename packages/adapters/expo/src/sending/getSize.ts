const encoder = new TextEncoder();

/** How many bytes it needs in JSON, as it travels: a line break and a quote need two there. */
export const getSize = (value: string | { [name: string]: unknown }) =>
  encoder.encode(JSON.stringify(value)).length;
