/** Does not compile as long as a member of a union is not handled. */
export const assertUnreachable = (value: never): never => {
  throw new Error(`Nobody handles ${JSON.stringify(value)}`);
};
