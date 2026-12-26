/** How a letter looks to the person who gets it. */
export type Look =
  | {
      type: "email";
      subject: string;
      html: string | null;
      text: string | null;
      files: string[];
    }
  | { type: "card"; title: string; text: string; link: string | null }
  | { type: "text"; text: string }
  /** A channel that nobody here has seen before. */
  | { type: "data" };
