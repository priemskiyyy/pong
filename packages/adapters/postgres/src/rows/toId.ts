export const toId = (row: unknown) => {
  if (typeof row !== "string") {
    throw new TypeError("The database answered no id");
  }

  return row;
};
