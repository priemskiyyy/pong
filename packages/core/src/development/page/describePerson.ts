import type { Outbox } from "src/development/types/Outbox";

export const describePerson = (to: Outbox["sent"][number]["to"]) => {
  if (to === null) {
    return "somebody who was forgotten";
  }

  if (typeof to.id === "string") {
    return `${to.who} ${to.id}`;
  }

  return `${to.who} ${JSON.stringify(to.id)}`;
};
