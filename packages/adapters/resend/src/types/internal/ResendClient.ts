import type { Resend } from "resend";

/** The part of the SDK that sends. */
export type ResendClient = {
  emails: Pick<Resend["emails"], "send">;
  batch: Pick<Resend["batch"], "send">;
};
