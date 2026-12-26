import { SCRIPT } from "src/development/page/SCRIPT";
import { askWhen } from "src/development/preview/askWhen";
import { readChoice } from "src/development/preview/readChoice";
import { showPreview } from "src/development/preview/showPreview";
import type { Listed } from "src/development/preview/types/Listed";
import type { PageAnswer } from "src/development/types/PageAnswer";
import type { PageRequest } from "src/development/types/PageRequest";
import { renderOccasion } from "src/examples/renderOccasion";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { OpenStore } from "src/types/internal/OpenStore";
import type { Showcase } from "src/types/internal/Showcase";

type Preview = {
  app: AppImplementation;
  history: OpenStore["history"];
  showcase: Showcase;
  shots: Listed[];
};

const show = async (
  { app, history, showcase, shots }: Preview,
  search: URLSearchParams,
) => {
  const choice = await readChoice(app, showcase, search);
  const { name, notification, person, occasion } = choice;
  const { sent, channels, problem } = await askWhen({ app, history }, choice);

  const shown = await Promise.all(
    [...notification.channels.keys()].map(async (channel) => {
      const told = channels.get(channel) ?? null;

      const shot = await renderOccasion(app, occasion.item, {
        name,
        channel,
        to: person.item,
        now: (told?.at ?? sent).getTime(),
      });

      return { channel, told, shot };
    }),
  );

  return showPreview({ choice, sent, problem, shown, shots });
};

/** Everything that the page of `createPreview()` can be asked. */
export const answerPreview = async (
  preview: Preview,
  { method, path, search }: PageRequest,
): Promise<PageAnswer> => {
  if (method === "GET" && path === "/") {
    return { type: "page", body: await show(preview, search) };
  }

  if (method === "GET" && path === "/preview.json") {
    return { type: "data", body: { shots: preview.shots } };
  }

  if (method === "GET" && path === "/page.js") {
    return { type: "script", body: SCRIPT };
  }

  return {
    type: "refused",
    status: 404,
    sentence: "There is GET / and GET /preview.json",
  };
};
