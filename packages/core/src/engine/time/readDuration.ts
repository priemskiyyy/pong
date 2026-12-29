import { is, ms } from "@priemskiyyy/noon";
import { refuse } from "src/engine/setup/refuse";
import { CENTURY } from "src/engine/time/CENTURY";

/** In milliseconds. */
export const readDuration = (duration: unknown) => {
  if (!is.duration(duration)) {
    return refuse(
      `"${duration}" is not a duration. Write for example "30s", "5m", "2h" or "7d"`,
    );
  }

  const milliseconds = ms(duration);

  if (milliseconds > CENTURY) {
    return refuse(`"${duration}" is longer than a hundred years`);
  }

  return milliseconds;
};
