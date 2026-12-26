import type { Look } from "src/development/types/Look";
import { isRecord } from "src/engine/values/isRecord";

const toText = (value: unknown) => {
  if (typeof value === "string") {
    return value;
  }

  return null;
};

const listFiles = (attachments: unknown) => {
  if (!Array.isArray(attachments)) {
    return [];
  }

  return attachments.flatMap((file: unknown) => {
    if (!isRecord(file)) {
      return [];
    }

    return [toText(file.filename) ?? toText(file.name) ?? "A file"];
  });
};

/** A channel says nothing about its look, so what it sends has to: a subject makes an email, and a title a card. */
export const getLook = (content: unknown): Look => {
  if (!isRecord(content)) {
    return { type: "data" };
  }

  const { subject, html, attachments, title, link } = content;
  const text = toText(content.text) ?? toText(content.body);

  if (typeof subject === "string") {
    return {
      type: "email",
      subject,
      html: toText(html),
      text,
      files: listFiles(attachments),
    };
  }

  if (typeof title === "string") {
    return { type: "card", title, text: text ?? "", link: toText(link) };
  }

  if (text !== null) {
    return { type: "text", text };
  }

  return { type: "data" };
};
