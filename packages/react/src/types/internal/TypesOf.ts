import type { OpenApp } from "src/types/internal/OpenApp";

export type TypesOf<App extends OpenApp> = NonNullable<App["~pong"]["types"]>;
