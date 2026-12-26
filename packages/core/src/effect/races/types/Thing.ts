/** Something that begins. `cut` interrupts it after so many turns of another fiber. */
export type Thing =
  | {
      type: "order";
      id: string;
      ending: "commit" | "roll back";
      /** The app forgot to wait for the send, so the transaction can end in the middle of it. */
      isForgotten: boolean;
      cut: number | null;
    }
  | { type: "work"; cut: number | null }
  | { type: "open" }
  | { type: "close" }
  | { type: "answer"; answer: "submitted" | "busy" | "lost" };
