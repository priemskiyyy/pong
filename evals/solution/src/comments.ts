import type { served } from "src/server";

type Id = { id: string };

export const tellAboutComment = async (
  notify: (typeof served)["notify"],
  given: { comment: Id; mentioned: Id[]; followers: Id[] },
) => {
  const { comment, mentioned, followers } = given;

  // The first one counts, so the mentions go first.
  await notify.comments.added(
    { to: mentioned, comment, why: "mention" },
    { tx: "none" },
  );
  await notify.comments.added(
    { to: followers, comment, why: "follow" },
    { tx: "none" },
  );
};
