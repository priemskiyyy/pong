import type { Markup } from "src/development/page/Markup";

export type PageAnswer =
  | { type: "page"; body: Markup }
  | { type: "script"; body: string }
  | { type: "data"; body: object }
  /** Something was done. The browser reads the page again. */
  | { type: "done"; open: string }
  | { type: "refused"; status: 400 | 403 | 404 | 413 | 500; sentence: string };
