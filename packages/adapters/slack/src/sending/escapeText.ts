/** What somebody typed is not a command. `<!channel>` in the title of a ticket would call everybody. */
export const escapeText = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
