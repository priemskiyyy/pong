import type { Plugin } from "src/types/Plugin";

/**
 * Unlocks `secret()`. `seal` runs before a secret is stored, and `open` right before it is sent.
 *
 * @example
 * ```ts
 * plugins: [secrets({ seal: vault.seal, open: vault.open })]
 * ```
 */
export const secrets = ({
  seal,
  open,
}: {
  seal: (plain: string) => Promise<string>;
  open: (sealed: string) => Promise<string>;
}): Plugin<"secrets", "secrets"> => ({
  "~pong": {
    type: "plugin",
    name: "secrets",
    implementation: {
      before: null,
      after: null,
      unlocks: { type: "secrets", vault: { seal, open } },
      counts: null,
      tracing: null,
    },
  },
});
