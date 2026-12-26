import type { Entity } from "src/types/Entity";
import type { Hint } from "src/types/Hint";
import type { PlainInput } from "src/types/internal/PlainInput";
import type { ReservedField } from "src/types/internal/ReservedField";
import type { Secret } from "src/types/Secret";

export type CheckedFields<Data, Unlocked> = {
  [Name in keyof Data]: Name extends ReservedField
    ? Hint<`"${Name}" is a word of Pong. Give this field another name`>
    : Data[Name] extends Secret<infer Schema>
      ? "secrets" extends Unlocked
        ? PlainInput<Schema>
        : Hint<"Add secrets() to plugins to use secret()">
      : Data[Name] extends Entity
        ? unknown
        : PlainInput<Data[Name]>;
};
