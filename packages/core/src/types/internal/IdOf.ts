export type IdOf<Read> = Read extends (ids: (infer Id)[]) => unknown
  ? { id: Id }
  : never;
