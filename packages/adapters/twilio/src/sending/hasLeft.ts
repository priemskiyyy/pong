import { isRecord } from "src/isRecord";
import { UNTRUSTED } from "src/UNTRUSTED";

/** The system calls before a connection stands. The code says less: a connection that stood can also end with `EHOSTUNREACH`. */
const BEFORE = new Set<unknown>(["connect", "getaddrinfo"]);

const isBeforeRequest = (error: unknown): boolean => {
  if (!isRecord(error)) {
    return false;
  }

  const { errors, syscall, code, cause } = error;

  // One for each address that the name has.
  if (Array.isArray(errors)) {
    return errors.every(isBeforeRequest);
  }

  return BEFORE.has(syscall) || UNTRUSTED.has(code) || isBeforeRequest(cause);
};

/** Whether a request that failed can have reached Twilio. */
export const hasLeft = (error: unknown) => !isBeforeRequest(error);
