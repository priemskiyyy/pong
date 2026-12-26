import type { Channel } from "src/types/Channel";
import type { Development } from "src/types/Development";
import type { AnyPlugin } from "src/types/internal/AnyPlugin";
import type { Tree } from "src/types/internal/Tree";

/** Everything about an app but its store, which only a layer knows. */
export type Outline = {
  setup: {
    channels: { [name: string]: Channel };
    people: { [who: string]: (ids: never[]) => unknown };
    plugins: AnyPlugin[];
    mode: "live" | { only: object[] } | Development;
  };
  features: Tree;
  renamed: { [old: string]: string };
};
