/**
 * The answer of a send. `moved` means the same one was waiting and now waits for the new time.
 *
 * @example
 * ```ts
 * const answer: Queued = await notify.chat.newMessage({ to: bob, message, room }, { tx });
 * ```
 */
export type Queued =
  | { status: "queued"; id: string }
  | { status: "moved"; id: string }
  | { status: "duplicate"; id: string }
  | { status: "limited" };
