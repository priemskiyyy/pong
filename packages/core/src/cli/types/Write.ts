/** How a stream writes. It says at the end whether that worked. */
export type Write = (
  text: string,
  onEnd: (error?: Error | null) => void,
) => boolean;
