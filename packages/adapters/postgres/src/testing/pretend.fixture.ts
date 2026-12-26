/** What somebody passes who writes JavaScript, or whose types are wrong. */
export function pretend<Value>(value: unknown): Value;

export function pretend(value: unknown) {
  return value;
}
