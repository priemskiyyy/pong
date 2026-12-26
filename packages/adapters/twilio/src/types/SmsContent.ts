/**
 * What an SMS says. Up to 1,600 characters, and every 160 of them cost one more. With a sign that is not in the old alphabet of phones, such as an emoji, it is every 70.
 *
 * @example
 * ```ts
 * const content: SmsContent = { text: `${code} is your code for Acme` };
 * ```
 */
export type SmsContent = { text: string };
