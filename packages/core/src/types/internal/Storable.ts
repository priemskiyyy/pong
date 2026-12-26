import type { Hint } from "src/types/Hint";
import type { Plain } from "src/types/internal/Plain";

/** What a channel sends waits in the database first. */
export type Storable<Content> = [Content] extends [Plain<Content>]
  ? unknown
  : Hint<"This waits in a database, so it must be plain data. For React, add render: it returns the HTML">;
