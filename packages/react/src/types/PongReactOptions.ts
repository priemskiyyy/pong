/**
 * `url` is where the server answers with `served.respond()`, and `open` is what your router does with a link. `fetch` is for an app that has to say who it is, for example on a phone.
 *
 * @example
 * ```ts
 * const options: PongReactOptions = {
 *   url: "https://acme.example/pong",
 *   open: navigate,
 *   fetch: (url, init) =>
 *     fetch(url, { ...init, headers: { ...init.headers, authorization } }),
 * };
 * ```
 */
export type PongReactOptions = {
  url: string;
  open: (link: string) => unknown;
  fetch?: (
    url: string,
    init: {
      method: "GET" | "POST";
      headers: { [name: string]: string };
      body?: string;
      signal: AbortSignal;
      /** The browser finishes it, also if the page is gone. */
      keepalive: boolean;
    },
  ) => Promise<{ status: number; json: () => Promise<unknown> }>;
};
