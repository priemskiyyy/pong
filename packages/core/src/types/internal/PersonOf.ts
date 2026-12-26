export type PersonOf<Read> = Read extends (
  ...args: never[]
) => Promise<(infer Person)[]>
  ? Person
  : never;
