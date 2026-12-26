/** What somebody threw, in one sentence. A database that does not answer throws several errors in one, and that one says nothing. */
export const describeError = (error: unknown): string => {
  if (!(error instanceof Error)) {
    return `${error}`;
  }

  if (error.message !== "") {
    return error.message;
  }

  if (error instanceof AggregateError && error.errors.length > 0) {
    return error.errors.map(describeError).join(", and ");
  }

  return error.name;
};
