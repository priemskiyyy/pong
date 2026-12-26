import type { OpenApp } from "src/types/internal/OpenApp";
import type { TypesOf } from "src/types/internal/TypesOf";

/** The kinds of people that an app writes to. */
export type KindOf<App extends OpenApp> = keyof TypesOf<App>["recipients"];
