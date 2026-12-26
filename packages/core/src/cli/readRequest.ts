import { parseArgs } from "node:util";
import type { Command } from "src/cli/types/Command";
import type { Request } from "src/cli/types/Request";
import { USAGE } from "src/cli/USAGE";
import { refuse } from "src/engine/setup/refuse";

const COMMON = ["app", "json"];

const readPort = (text: string | undefined) => {
  if (text === undefined) {
    return null;
  }

  if (!/^\d+$/.test(text)) {
    return refuse(`--port needs a number, and not "${text}"`);
  }

  return parseInt(text, 10);
};

/** Reads what stands after the command, and refuses what does not belong to it. */
export const readRequest = (
  name: string,
  { words, options }: Command,
  given: string[],
): Request => {
  const { values, positionals } = parseArgs({
    args: given,
    allowPositionals: true,
    options: {
      app: { type: "string" },
      json: { type: "boolean", default: false },
      update: { type: "boolean", default: false },
      accept: { type: "string", multiple: true, default: [] },
      port: { type: "string" },
    },
  });

  // Whoever writes --port 4 after check believes that it does something.
  for (const { name: option } of parseArgs({
    args: given,
    strict: false,
    tokens: true,
  }).tokens.filter((token) => token.kind === "option")) {
    if (![...COMMON, ...options].includes(option)) {
      refuse(`${name} has no --${option}\n\n${USAGE}`);
    }
  }

  if (positionals.length > words) {
    refuse(`${name} does not know "${positionals[words]}"\n\n${USAGE}`);
  }

  if (positionals.length < words) {
    refuse(`${name} needs more to go on\n\n${USAGE}`);
  }

  return {
    words: positionals,
    app: values.app ?? null,
    json: values.json,
    update: values.update,
    accept: values.accept,
    port: readPort(values.port),
  };
};
