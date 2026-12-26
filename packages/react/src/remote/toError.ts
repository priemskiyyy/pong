export const toError = (cause: unknown) => {
  if (cause instanceof Error) {
    return cause;
  }

  return new Error("The request failed", { cause });
};
