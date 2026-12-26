import type { Marked } from "src/types/internal/Marked";

/** The member of a union that belongs to this input, or the only one there is. */
type Partner<Input, Output> = [Extract<Output, Input>] extends [never]
  ? Output
  : Extract<Output, Input>;

/** A field in every member of a union that has it. */
type FieldOf<Output, Key> = Output extends unknown
  ? Key extends keyof Output
    ? Output[Key]
    : never
  : never;

/**
 * The input of a schema with the brands of its output. Zod and Valibot brand only the output, so a message id would be accepted where a room id belongs.
 */
export type Given<Input, Output> = unknown extends Input
  ? Input
  : Input extends string | number
    ? Marked<Input, Extract<Output, Input>>
    : Input extends object
      ? {
          [Key in keyof Input]: Given<
            Input[Key],
            FieldOf<Partner<Input, Output>, Key>
          >;
        }
      : Input;
