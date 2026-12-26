import type { Letter } from "src/oracles/types/Letter";

export const isSameLetter = (one: Letter, other: Letter) =>
  one.notification === other.notification &&
  one.person === other.person &&
  one.id === other.id;
