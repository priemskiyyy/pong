import { TAG } from "src/TAG";

/** Resend takes letters, digits, `_` and `-`. */
export const toTags = ({ name }: { name: string }) => [
  { name: TAG, value: name.replaceAll(/[^\w-]/g, "_").slice(0, 256) },
];
