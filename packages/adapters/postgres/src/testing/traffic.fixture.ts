import { Traffic } from "src/testing/Traffic";

/** That of all databases of this test, and of the thread that hashes for it. */
export const traffic = new Traffic();

const digest = crypto.subtle.digest.bind(crypto.subtle);

Object.defineProperty(crypto.subtle, "digest", {
  configurable: true,
  value: (...input: Parameters<typeof digest>) =>
    traffic.follow(() => digest(...input)),
});
