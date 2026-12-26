const WITH = /^\s*with (recursive )?/;

/** The name of the send comes in as `pong.inside`. That type refuses it, and with it the whole statement, once the transaction is over in which the send began. */
export const stayInside = (statement: string, place: number) => {
  const inside = `inside as (select $${place}::pong.inside)`;
  const [start, recursive = ""] = WITH.exec(statement) ?? [];

  if (start === undefined) {
    return `with ${inside} ${statement}`;
  }

  return `with ${recursive}${inside}, ${statement.slice(start.length)}`;
};
