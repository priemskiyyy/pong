import type { OpenSettings } from "src/types/internal/OpenSettings";
import type { WordsFor } from "src/types/internal/WordsFor";
import type { Saved } from "src/types/Saved";
import type { SettingsChange } from "src/types/SettingsChange";
import type { Switch } from "src/types/Switch";
import type { SwitchList } from "src/types/SwitchList";

type Changeable<Settings> = {
  settings: Settings;
  change: (change: SettingsChange<Settings>) => Promise<Saved>;
};

/**
 * The settings as lists for the screen, in the order of your words. A phone may hold an app that is older than the server, or newer, so it leaves out what one of them does not know.
 *
 * @example
 * ```tsx
 * const view = useSettings();
 *
 * if (view.status === "ready") {
 *   const { all, each } = listSettings(view, WORDS);
 * }
 * ```
 */
export function listSettings<Settings>(
  view: Changeable<Settings>,
  words: WordsFor<Settings>,
): SwitchList;

export function listSettings(
  { settings, change }: Changeable<OpenSettings>,
  words: {
    all: { [channel: string]: string };
    each: { [feature: string]: { [name: string]: string } };
  },
): SwitchList {
  const listSwitches = (
    channels: { [channel: string]: boolean } | undefined,
    toChange: (part: {
      [channel: string]: boolean;
    }) => SettingsChange<OpenSettings>,
  ) =>
    Object.entries(words.all).flatMap(([channel, title]): Switch[] => {
      const isOn = channels?.[channel];

      if (isOn === undefined) {
        return [];
      }

      return [
        {
          channel,
          title,
          isOn,
          change: (next) => change(toChange({ [channel]: next })),
        },
      ];
    });

  return {
    all: listSwitches(settings.all, (all) => ({ all })),
    each: Object.entries(words.each).flatMap(([feature, titles]) =>
      Object.entries(titles).flatMap(([name, title]) => {
        const switches = listSwitches(
          settings.each[feature]?.[name],
          (part) => ({ each: { [feature]: { [name]: part } } }),
        );

        if (switches.length === 0) {
          return [];
        }

        return [{ name: `${feature}.${name}`, title, switches }];
      }),
    ),
  };
}
