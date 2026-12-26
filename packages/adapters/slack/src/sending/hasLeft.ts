import { isRecord } from "src/isRecord";
import { UNTRUSTED } from "src/UNTRUSTED";

/** The system calls before a connection stands. The code says less: a connection that stood can also end with `EHOSTUNREACH`. */
const BEFORE = new Set<unknown>(["connect", "getaddrinfo"]);

/** `fetch` gave up before there was a connection, or Node found a character that no header can have. */
const NOTHING = new Set<unknown>([
  "UND_ERR_CONNECT_TIMEOUT",
  "ERR_INVALID_CHAR",
]);

const isBeforeRequest = (error: unknown): boolean => {
  if (!isRecord(error)) {
    return false;
  }

  const { errors, syscall, code, message, original, cause } = error;

  // One for each address that the name has.
  if (Array.isArray(errors)) {
    return errors.every(isBeforeRequest);
  }

  if (BEFORE.has(syscall) || NOTHING.has(code) || UNTRUSTED.has(code)) {
    return true;
  }

  // A token that cannot be in a header.
  if (typeof message === "string" && message.startsWith("Headers.")) {
    return true;
  }

  return isBeforeRequest(original ?? cause);
};

/** Whether a request that failed can have reached Slack. The SDK puts what went wrong into an error of its own. */
export const hasLeft = (error: unknown) => !isBeforeRequest(error);
