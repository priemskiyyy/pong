/** Nobody can change a row that a transaction handed out. */
export const freeze = <Value>(value: Value): Value => {
  if (typeof value === "object" && value !== null) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }

  return value;
};
