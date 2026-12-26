import type { SettingsOf } from "@priemskiyyy/pong";
import type { KindOf } from "src/types/internal/KindOf";
import type { OpenApp } from "src/types/internal/OpenApp";
import type { TypesOf } from "src/types/internal/TypesOf";

type ChannelIn<Each> = {
  [Feature in keyof Each]: {
    [Name in keyof Each[Feature]]: keyof Each[Feature][Name];
  }[keyof Each[Feature]];
}[keyof Each];

type SettingsWith<Each> = {
  all: { [Channel in ChannelIn<Each>]: boolean };
  each: { [Feature in keyof Each]: Each[Feature] };
};

/**
 * What this kind of person can switch on and off, and nothing else. `all` is the big switch of a channel, and `each` is one notification. Both have to be on.
 *
 * @example
 * ```ts
 * const isLoud = ({ each }: Settings<typeof served, "user">) => each.chat.newMessage.push;
 * ```
 */
export type Settings<
  App extends OpenApp,
  Who extends KindOf<App>,
> = SettingsWith<SettingsOf<TypesOf<App>["features"], Who>>;
