import { HOUR } from "src/engine/time/HOUR";

/** Whatever is further away is a mistake, and most databases cannot keep it. */
export const CENTURY = 36_525 * 24 * HOUR;
