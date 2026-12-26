import type { Definition } from "src/types/internal/Definition";
import type { OpenFields } from "src/types/internal/OpenFields";

type Wanted<Described extends Definition> =
  | (Described["kind"] extends "news" ? "news" : never)
  | ([keyof Described["data"]] extends [keyof OpenFields<Described["data"]>]
      ? never
      : "secrets");

/** What a notification needs from a plugin, and this Pong does not have. */
export type MissingPlugin<Described extends Definition, Unlocked> = {
  news: "Add consent() to plugins to serve news";
  secrets: "Add secrets() to plugins to serve a secret()";
}[Exclude<Wanted<Described>, Unlocked>];
