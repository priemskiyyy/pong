/** What a database can keep. A value that is not plain, or `any`, becomes `never` where it stands. */
export type Plain<Value> = 0 extends 1 & Value
  ? never
  : Value extends string
    ? string
    : Value extends number
      ? number
      : Value extends boolean | null | undefined
        ? Value
        : Value extends (...args: never[]) => unknown
          ? never
          : Value extends (infer Item)[]
            ? Plain<Item>[]
            : Value extends object
              ? { [Key in keyof Value]: Plain<Value[Key]> }
              : never;
