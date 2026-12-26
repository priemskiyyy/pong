/** The output if it is the same value with a brand. A brand is a key that the plain value does not have. */
export type Marked<Input, Output> = [Output] extends [never]
  ? Input
  : [keyof Output] extends [keyof Input]
    ? Input
    : Output;
