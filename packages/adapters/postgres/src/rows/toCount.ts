export const toCount = (row: unknown) => {
  if (typeof row !== "number") {
    throw new TypeError("The database counted nothing");
  }

  return row;
};
