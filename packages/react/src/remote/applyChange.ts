import type { OpenSettings } from "src/types/internal/OpenSettings";
import type { SettingsChange } from "src/types/SettingsChange";

type Channels = { [channel: string]: boolean };

const switchChannels = (
  channels: Channels,
  change: SettingsChange<Channels> = {},
) =>
  Object.fromEntries(
    Object.entries(channels).map(([channel, isOn]) => [
      channel,
      change[channel] ?? isOn,
    ]),
  );

/** The switches after a change. What the server has not named is nobody's switch. */
export const applyChange = (
  { all, each }: OpenSettings,
  change: SettingsChange<OpenSettings>,
): OpenSettings => ({
  all: switchChannels(all, change.all),
  each: Object.fromEntries(
    Object.entries(each).map(([feature, notifications]) => [
      feature,
      Object.fromEntries(
        Object.entries(notifications).map(([name, channels]) => [
          name,
          switchChannels(channels, change.each?.[feature]?.[name]),
        ]),
      ),
    ]),
  ),
});
