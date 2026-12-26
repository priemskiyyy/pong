import type { Io } from "src/cli/types/Io";
import { refuse } from "src/engine/setup/refuse";
import { isRecord } from "src/engine/values/isRecord";
import type { Preview } from "src/types/Preview";

const PLACES = ["ts", "mts", "tsx", "js", "mjs"].map(
  (ending) => `pong.config.${ending}`,
);

const EXAMPLE = `export const preview = createPreview(served, { examples, people: { user: [bob] } });`;

const isPreview = (value: unknown): value is Preview =>
  isRecord(value) &&
  isRecord(value["~pong"]) &&
  value["~pong"].type === "preview";

/** What a file exports. Without "type": "module", the whole of it can stand in `default` once more. */
const listExports = (loaded: object) => {
  const values: unknown[] = Object.values(loaded);

  return values.flatMap((value) => {
    if (!isRecord(value) || isPreview(value)) {
      return [value];
    }

    return Object.values(value);
  });
};

/** The app that a command is about, with its examples. */
export const loadPreview = async (
  io: Io,
  app: string | null,
): Promise<Preview> => {
  const file = app ?? PLACES.find(io.exists);

  if (file === undefined) {
    return refuse(
      `There is no pong.config.ts here. Write one, or name another file with --app:\n\n${EXAMPLE}`,
    );
  }

  const preview = listExports(await io.load(file)).find(isPreview);

  if (preview === undefined) {
    return refuse(`${file} exports no preview. Add one:\n\n${EXAMPLE}`);
  }

  return preview;
};
