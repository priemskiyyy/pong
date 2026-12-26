import { CENTURY } from "src/engine/time/CENTURY";
import { PongError } from "src/utils/PongError";

const UNITS = new Map([
  ["s", 1000],
  ["m", 60_000],
  ["h", 3_600_000],
  ["d", 86_400_000],
]);

export const toMilliseconds = (duration: unknown) => {
  const [, amount, unit] =
    /^(\d+(?:\.\d+)?)([smhd])$/.exec(`${duration}`) ?? [];

  const size = UNITS.get(`${unit}`);

  if (size === undefined) {
    throw new PongError({
      code: "INVALID_CONFIGURATION",
      message: `"${duration}" is not a duration. Write for example "30s", "5m", "2h" or "7d"`,
    });
  }

  const milliseconds = Number(amount) * size;

  if (milliseconds > CENTURY) {
    throw new PongError({
      code: "INVALID_CONFIGURATION",
      message: `"${duration}" is longer than a hundred years`,
    });
  }

  return milliseconds;
};
