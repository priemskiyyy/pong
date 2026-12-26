import type { Shown } from "@priemskiyyy/pong";
import { escapeText } from "src/sending/escapeText";
import type { SlackContent } from "src/types/SlackContent";

/** Bold ends with the line, and titles often come from what somebody typed. */
const toLine = (text: string) => text.trim().replaceAll(/\s*[\r\n]+\s*/g, " ");

/** A notification that has no words of its own for Slack. */
export const toWords = ({ title, text, link }: Shown): SlackContent => {
  const lines = [
    `*${escapeText(toLine(title))}*`,
    escapeText(text),
    escapeText(link),
  ];

  return { text: lines.filter((line) => line !== "").join("\n") };
};
