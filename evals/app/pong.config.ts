import { createPreview } from "@priemskiyyy/pong/development";
import { examples, people } from "src/examples";
import { served } from "src/server";

export const preview = createPreview(served, { examples, people });
