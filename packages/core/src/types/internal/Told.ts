/** What the plugins were told about a person. If it changes before the message leaves, they are asked again. */
export type Told = {
  preference: boolean | null;
  counts: { after: number; count: number }[];
};
