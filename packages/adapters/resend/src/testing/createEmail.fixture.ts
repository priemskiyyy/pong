import { render, toPlainText } from "react-email";
import { Resend } from "resend";
import { resend } from "src/resend";
import { Basic } from "src/testing/Basic.fixture";

/** The channel with the real SDK, which talks to a server of the test. */
export const createEmail = (url: string) =>
  resend({
    client: () => new Resend("re_test", { baseUrl: url }),
    from: "Acme <hi@acme.com>",
    react: { render, toPlainText },
    template: Basic,
  });
