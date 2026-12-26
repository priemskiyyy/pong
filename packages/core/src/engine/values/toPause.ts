import { PongError } from "src/utils/PongError";

const UNITS = new Map([
  ["s", 1000],
  ["min", 60_000],
]);

/** The time between two messages at this rate. Without a rate there is none. */
export const toPause = (rate: string | undefined) => {
  if (rate === undefined) {
    return 0;
  }

  const [, amount, unit] = /^(\d+(?:\.\d+)?)\/(s|min)$/.exec(rate) ?? [];
  const size = UNITS.get(`${unit}`);

  if (size === undefined || Number(amount) === 0) {
    throw new PongError({
      code: "INVALID_CONFIGURATION",
      message: `"${rate}" is not a rate. Write for example "10/s" or "100/min"`,
    });
  }

  return Math.ceil(size / Number(amount));
};
