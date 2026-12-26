/** How a command ended: with a code for the shell, or not yet, because a page is open. */
export type End = 0 | 1 | 2 | { stop: () => Promise<void> };
