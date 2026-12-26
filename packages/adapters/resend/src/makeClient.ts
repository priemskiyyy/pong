/** `null` if it cannot be made, mostly because there is no key. The error is left out, because it can hold the key. */
export const makeClient = <Client>(client: () => Client) => {
  try {
    return client();
  } catch {
    return null;
  }
};
