import { Context } from "effect";
import type { createEffectNotify } from "src/effect/serving/createEffectNotify";
import { createStatics } from "src/effect/serving/createStatics";
import type { EffectService } from "src/effect/types/internal/EffectService";
import type { EffectTree } from "src/effect/types/internal/EffectTree";
import type { Outline } from "src/effect/types/internal/Outline";

/** What `pong.Service()` returns. Which notifications and people these are, only the types know. */
export function createService<
  Self,
  Id extends string,
  Features extends EffectTree,
  Channels,
  Recipients,
  PluginName extends string,
  Unlocked,
  PluginServices,
>(
  id: Id,
  outline: Outline,
): EffectService<
  Self,
  Id,
  Features,
  Channels,
  Recipients,
  PluginName,
  Unlocked,
  PluginServices
>;

export function createService(id: string, outline: Outline): object {
  const tag = Context.Service<object, ReturnType<typeof createEffectNotify>>()(
    id,
  );

  return Object.assign(tag, createStatics(tag, outline));
}
