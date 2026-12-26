/** `null` if it cannot be made, mostly because there is no access token. The error is left out, because it can hold the token. */
export const makeClient = <Client>(client: () => Client) => {
  try {
    return client();
  } catch {
    return null;
  }
};
