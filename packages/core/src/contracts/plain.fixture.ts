import { base } from "src/contracts/base.fixture";
import { Pong, quietHours } from "src/index";

/** A Pong without consent(), secrets() and preferences(). */
export const plain = new Pong({
  ...base,
  plugins: [quietHours({ from: "22:00", until: "08:00" })],
});
