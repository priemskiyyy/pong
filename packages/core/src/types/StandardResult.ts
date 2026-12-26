/**
 * What a Standard Schema answers: the parsed value, or what is wrong with it.
 *
 * @example
 * ```ts
 * const result: StandardResult<string> = { value: "Design" };
 * ```
 */
export type StandardResult<Output = unknown> =
  | { value: Output; issues?: undefined }
  | { issues: ArrayLike<{ message: string }> };
