import type { IncomingMessage } from "node:http";

const NAMES = /^(?:localhost|127\.0\.0\.1)(?::\d+)?$/;

/** Only this computer connects, but a site that is open in its browser may try as well: with a name of its own that points here, or with a form that it sends here. */
export const isFromHere = ({ method, headers }: IncomingMessage) => {
  const { host = "", origin } = headers;

  if (!NAMES.test(host)) {
    return false;
  }

  return (
    method === "GET" || origin === undefined || origin === `http://${host}`
  );
};
