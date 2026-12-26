import { PongError } from "src/utils/PongError";

/** The types say most of it earlier. This is for whoever got around them. */
export const refuse = (message: string): never => {
  throw new PongError({ code: "INVALID_CONFIGURATION", message });
};
