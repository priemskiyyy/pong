import type { EffectHandle } from "src/effect/types/internal/EffectHandle";
import type { EffectTree } from "src/effect/types/internal/EffectTree";
import type { Needs } from "src/effect/types/internal/Needs";
import type { Notification } from "src/types/Notification";

/** `notify`, with a handle for each notification, by feature and name. */
export type EffectNotify<
  Features extends EffectTree,
  PluginName extends string,
  Unlocked,
  PeopleServices,
  PluginServices,
> = {
  [Feature in keyof Features]: {
    [
      Name in keyof Features[Feature]
    ]: Features[Feature][Name] extends Notification<infer Described> &
      Needs<infer Services>
      ? EffectHandle<
          Described,
          PluginName,
          Unlocked,
          Services | PluginServices,
          PeopleServices
        >
      : never;
  };
};
