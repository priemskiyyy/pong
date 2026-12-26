/** `old`: nothing breaks, but the file does not know everything. `broken`: something would be lost, and nobody has said that this is fine. */
export type CheckStatus = "current" | "old" | "written" | "broken";
