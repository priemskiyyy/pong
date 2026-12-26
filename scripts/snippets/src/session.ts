import { UserId } from "src/ids";

/** Who is signed in. Your auth library knows it. */
export const readSession = async (request: Request) => {
  if (request.headers.get("cookie") === null) {
    return null;
  }

  return { id: UserId.parse("bob") };
};

/** Your server forgets who is signed in. */
export const endSession = async () => {
  await fetch("/session", { method: "DELETE" });
};
