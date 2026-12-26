import { db } from "src/db";
import { app, comment, notification } from "src/pong";
import { z } from "zod";

export const added = notification({
  kind: "activity",
  to: "user",
  data: { comment, why: z.enum(["mention", "follow"]) },
  unique: ({ comment }) => comment,
  access: ({ to, comment }) => db.canRead(to.id, comment.documentId),
  channels: { push: "now", inbox: "now" },
  content: ({ comment, why }) => ({
    title:
      why === "mention"
        ? `${comment.author} mentioned you`
        : `${comment.author} commented`,
    text: comment.text,
    opens: app.document({ id: comment.documentId }),
  }),
});
