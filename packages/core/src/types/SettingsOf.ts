import type { Switchable } from "src/types/internal/Switchable";

/**
 * What this kind of person can switch off, and nothing else. A notification for a team never shows up on the screen of a user.
 *
 * @example
 * ```ts
 * const { each } = await served.person({ user: bob }).settings();
 * const isOn = each.chat.newMessage.push;
 * ```
 */
export type SettingsOf<Features, Who> = {
  -readonly [
    Feature in keyof Features as {
      [Name in keyof Features[Feature]]: Switchable<
        Features[Feature][Name],
        Who
      >;
    }[keyof Features[Feature]] extends never
      ? never
      : Feature
  ]: {
    -readonly [
      Name in keyof Features[Feature] as Switchable<
        Features[Feature][Name],
        Who
      > extends never
        ? never
        : Name
    ]: Switchable<Features[Feature][Name], Who>;
  };
};
