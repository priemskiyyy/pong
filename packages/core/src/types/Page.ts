import type { Brand } from "src/types/Brand";

/**
 * A page of the app, made with what `pages()` returns.
 *
 * @example
 * ```ts
 * const page: Page = app.room({ id });
 * ```
 */
export type Page = Brand<{ type: string; data: object }, "page">;
