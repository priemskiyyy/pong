/** Stands in for the one of the core in the crash run: a month is two seconds, so that servers also die while they clean up, and something that still waits is often older. */
export const readMemory = () => ({ messages: 2_000, keys: 60_000 });
