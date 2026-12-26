/** What the database of the app says right now. */
export type AppState = {
  /** Who left which room, as "bob a". Everybody starts in every room. */
  left: Set<string>;
  deleted: Set<string>;
  isBroken: boolean;
};
