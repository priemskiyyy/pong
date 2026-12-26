/** One object instead of several. With `& {}`, an editor shows its fields and not the name of this helper. */
export type Flat<Type> = { [Key in keyof Type]: Type[Key] } & {};
