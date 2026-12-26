import { isRecord } from "src/isRecord";
import { UNTRUSTED } from "src/UNTRUSTED";

/** The system calls before a connection stands. The code says less: a connection that stood can also end with `EHOSTUNREACH`. */
const BEFORE = new Set<unknown>(["connect", "getaddrinfo"]);

const isBeforeConnection = (cause: unknown): boolean => {
  if (!isRecord(cause)) {
    return false;
  }

  const { errors, syscall, code } = cause;

  // One for each address that the name has.
  if (Array.isArray(errors)) {
    return errors.every(isBeforeConnection);
  }

  return (
    BEFORE.has(syscall) ||
    code === "UND_ERR_CONNECT_TIMEOUT" ||
    UNTRUSTED.has(code)
  );
};

/** Whether a request that failed can have reached Expo. */
export const hasLeft = (error: unknown) => {
  if (!(error instanceof TypeError)) {
    return true;
  }

  // An access token that cannot be in a header. That fails before there is a request.
  if (error.message.startsWith("Headers.")) {
    return false;
  }

  return !isBeforeConnection(error.cause);
};
