/** The room of a chat message is the first letter of its id. */
export const getRoom = (id: string) => id.slice(0, 1);
