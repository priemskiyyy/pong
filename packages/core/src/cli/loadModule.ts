import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { adviseLoading } from "src/cli/adviseLoading";
import { refuse } from "src/engine/setup/refuse";

const load = (file: string): Promise<object> =>
  import(pathToFileURL(file).href);

/** `tsx`, if the project of the app has it. */
const findTsx = (folder: string) => {
  try {
    return createRequire(path.join(folder, "package.json")).resolve("tsx");
  } catch {
    return null;
  }
};

/** Node reads only simple TypeScript. With `tsx`, it reads what a bundler reads, and Bun does that by itself. */
export const loadModule = async (
  folder: string,
  file: string,
): Promise<object> => {
  const isNode = process.versions.bun === undefined;
  const tsx = isNode ? findTsx(folder) : null;

  try {
    if (tsx !== null) {
      await load(tsx);
    }

    return await load(file);
  } catch (error) {
    return refuse(
      `${path.relative(folder, file)} cannot be loaded. ${adviseLoading(error, { canReadAll: !isNode || tsx !== null })}`,
    );
  }
};
