/** Following a message is never worth the message, so what breaks there is only printed. */
export const reportLost = (name: string, error: unknown) => {
  console.error(`pong: the plugin "${name}" could not follow a message`, error);
};
