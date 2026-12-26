/** `lost`: the connection broke, and Pong does not know whether the provider took it. `silent`: so it is for this one of a batch, and the others have an answer. */
export type Answered = "yes" | "busy" | "refused" | "lost" | "silent";
