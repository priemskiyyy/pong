/**
 * The person as a channel or a plugin sees them. Never an address, and never data. `who` is their name in `people`, and with `Recipient<typeof people>` the type knows every `id`.
 *
 * @example
 * ```ts
 * const to: Recipient = { who: "user", id: "bob", locale: "en", zone: "Europe/Berlin" };
 * ```
 */
export type Recipient<People = unknown> = unknown extends People
  ? { who: string; id: unknown; locale: string; zone: string }
  : {
      [Who in keyof People]: People[Who] extends (ids: (infer Id)[]) => unknown
        ? { who: Who; id: Id; locale: string; zone: string }
        : never;
    }[keyof People];
