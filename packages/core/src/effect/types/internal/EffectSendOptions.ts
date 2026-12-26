import type { SendOptions } from "src/types/SendOptions";

/** Without `tx`: a send joins the transaction it is in. */
export type EffectSendOptions<Names, When> = {
  at?: When;
  /** Just these channels, this time. For the same data, a channel is used again if it was never tried or did not work. */
  only?: NonNullable<SendOptions<never, Names>["only"]>;
};
