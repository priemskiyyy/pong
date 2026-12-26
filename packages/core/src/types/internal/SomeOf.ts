/** At least one of the fields, if there are any. */
export type SomeOf<Data> = [keyof Data] extends [never]
  ? unknown
  : {
      [Name in keyof Data]: { [Key in Name]: Data[Key] } & {
        [Key in Exclude<keyof Data, Name>]?: Data[Key];
      };
    }[keyof Data];
