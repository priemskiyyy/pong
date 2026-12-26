import type { PageAnswer } from "src/development/types/PageAnswer";
import { assertUnreachable } from "src/engine/values/assertUnreachable";

type Written = {
  status: number;
  headers: { [name: string]: string };
  body: string;
};

/** Emails come with styles and pictures of their own, and with scripts that must not run. */
const RULES = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'unsafe-inline' https:",
  "img-src https: http: data:",
  "font-src https: data:",
  "connect-src 'self'",
  "form-action 'self'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
];

const writeText = (status: number, type: string, body: string): Written => ({
  status,
  headers: { "content-type": `${type}; charset=utf-8` },
  body,
});

export const writeAnswer = (answer: PageAnswer): Written => {
  if (answer.type === "page") {
    const { headers, ...written } = writeText(
      200,
      "text/html",
      answer.body.text,
    );

    return {
      ...written,
      headers: { ...headers, "content-security-policy": RULES.join("; ") },
    };
  }

  if (answer.type === "script") {
    return writeText(200, "text/javascript", answer.body);
  }

  if (answer.type === "data") {
    return writeText(
      200,
      "application/json",
      `${JSON.stringify(answer.body, null, 2)}\n`,
    );
  }

  if (answer.type === "done") {
    return { status: 303, headers: { location: answer.open }, body: "" };
  }

  if (answer.type === "refused") {
    return writeText(answer.status, "text/plain", `${answer.sentence}\n`);
  }

  return assertUnreachable(answer);
};
