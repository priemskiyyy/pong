import { Schema } from "effect";

/** One that asks no service: the types let no other in, because nobody could answer it before the message is sent. */
type Alone = Schema.ConstraintDecoder<unknown> &
  Schema.ConstraintEncoder<unknown>;

export const isEffectSchema = (value: unknown): value is Alone =>
  Schema.isSchema(value);
