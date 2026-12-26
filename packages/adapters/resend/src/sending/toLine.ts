/** Resend refuses a subject with a line break, and titles often come from what somebody typed. */
export const toLine = (text: string) =>
  text.trim().replaceAll(/\s*[\r\n]+\s*/g, " ");
