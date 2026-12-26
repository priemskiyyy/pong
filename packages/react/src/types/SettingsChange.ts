/**
 * Some of the switches, in the form of the settings themselves.
 *
 * @example
 * ```ts
 * const quiet: SettingsChange<Settings<typeof served, "user">> = {
 *   each: { chat: { newMessage: { push: false } } },
 * };
 * ```
 */
export type SettingsChange<Settings> = {
  [Part in keyof Settings]?: Settings[Part] extends boolean
    ? boolean
    : SettingsChange<Settings[Part]>;
};
