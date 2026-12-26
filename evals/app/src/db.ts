type User = {
  id: string;
  name: string;
  locale: string;
  zone: string;
  email: string | null;
  phone: string | null;
  pushToken: string | null;
};

/** What the tables hold. The tests change them. */
export const tables: {
  users: User[];
  rooms: { id: string; name: string }[];
  messages: { id: string; roomId: string; author: string; text: string }[];
  documents: { id: string; title: string; readers: string[] }[];
  comments: { id: string; documentId: string; author: string; text: string }[];
  tasks: { id: string; userId: string; isDone: boolean }[];
  mutes: { userId: string; roomId: string }[];
} = {
  users: [
    {
      id: "bob",
      name: "Bob",
      locale: "en",
      zone: "Europe/Berlin",
      email: "bob@acme.example",
      phone: "+491700000",
      pushToken: "bobs-phone",
    },
    {
      id: "ann",
      name: "Ann",
      locale: "en",
      zone: "America/New_York",
      email: "ann@acme.example",
      phone: null,
      pushToken: "anns-phone",
    },
  ],
  rooms: [
    { id: "design", name: "Design" },
    { id: "sales", name: "Sales" },
  ],
  messages: [
    { id: "m1", roomId: "design", author: "Ann", text: "The logo is ready" },
    { id: "m2", roomId: "sales", author: "Ann", text: "We won" },
  ],
  documents: [{ id: "d1", title: "Plan", readers: ["bob", "ann"] }],
  comments: [
    { id: "c1", documentId: "d1", author: "Ann", text: "Is this still true?" },
  ],
  tasks: [
    { id: "t1", userId: "bob", isDone: false },
    { id: "t2", userId: "ann", isDone: false },
  ],
  mutes: [],
};

const find = <Row extends { id: string }>(rows: Row[], ids: string[]) =>
  rows.filter(({ id }) => ids.includes(id));

/** The database of the app. */
export const db = {
  users: async (ids: string[]) => find(tables.users, ids),
  rooms: async (ids: string[]) => find(tables.rooms, ids),
  messages: async (ids: string[]) => find(tables.messages, ids),
  documents: async (ids: string[]) => find(tables.documents, ids),
  comments: async (ids: string[]) => find(tables.comments, ids),
  canRead: async (userId: string, documentId: string) =>
    tables.documents.some(
      ({ id, readers }) => id === documentId && readers.includes(userId),
    ),
  openTasks: async (userId: string) =>
    tables.tasks.filter((task) => task.userId === userId && !task.isDone)
      .length,
  isMuted: async (userId: string, roomId: string) =>
    tables.mutes.some(
      (mute) => mute.userId === userId && mute.roomId === roomId,
    ),
};
