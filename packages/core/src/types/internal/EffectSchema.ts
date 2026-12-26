/** An Effect Schema, as it is. Only the Effect entry lets one in, and only one that asks no service: nobody could answer it before the message is sent. */
export type EffectSchema<Value = unknown, Encoded = unknown> = {
  Type: Value;
  Encoded: Encoded;
  DecodingServices: never;
  EncodingServices: never;
};
