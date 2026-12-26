import type { Answer, Confirms } from "@priemskiyyy/pong";

/** Expo says later what became of a push, so each one that it took has an id. */
export type PushAnswer = Answer<Exclude<Confirms, string>>;
