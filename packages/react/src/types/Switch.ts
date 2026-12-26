import type { Saved } from "src/types/Saved";

/**
 * One switch, ready for the screen.
 *
 * @example
 * ```tsx
 * const Row = ({ title, isOn, change }: Switch) => (
 *   <input type="checkbox" aria-label={title} checked={isOn} onChange={() => change(!isOn)} />
 * );
 * ```
 */
export type Switch = {
  channel: string;
  title: string;
  isOn: boolean;
  change: (isOn: boolean) => Promise<Saved>;
};
