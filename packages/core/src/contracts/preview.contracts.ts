import { createPreview } from "src/development";
import { bob, guest, ops } from "src/laws/people.fixture";
import { examples } from "src/sample/examples";
import { served } from "src/sample/server";

const people = { user: [bob], guest: [guest], team: [ops] };
const { account, chat } = examples;

export const verifyPreview = async () => {
  const preview = createPreview(served, { examples, people });

  // @ts-expect-error the orders have no examples
  createPreview(served, { examples: { account, chat }, people });

  // @ts-expect-error nobody says who it is for
  createPreview(served, { examples });

  // @ts-expect-error a port is a number
  await preview.start({ port: "4401" });

  // @ts-expect-error there is only this computer, and nothing opens it to others
  await preview.start({ port: 4401, host: "0.0.0.0" });

  const started = await preview.start({ port: 4401 });

  // @ts-expect-error it may not have started, so look at the status first
  await started.stop();

  if (started.status === "failed") {
    return started.error;
  }

  return started.stop();
};
