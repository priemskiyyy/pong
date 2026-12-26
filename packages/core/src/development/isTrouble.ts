import { TROUBLES } from "src/development/TROUBLES";
import type { Trouble } from "src/types/Trouble";

export const isTrouble = (value: string | null): value is Trouble =>
  value !== null && Object.hasOwn(TROUBLES, value);
