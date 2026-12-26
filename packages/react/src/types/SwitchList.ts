import type { Switch } from "src/types/Switch";

/**
 * A settings screen as lists: the big switches first, and then a few for each notification.
 *
 * @example
 * ```tsx
 * const Titles = ({ each }: SwitchList) => each.map(({ name, title }) => <h2 key={name}>{title}</h2>);
 * ```
 */
export type SwitchList = {
  all: Switch[];
  each: { name: string; title: string; switches: Switch[] }[];
};
