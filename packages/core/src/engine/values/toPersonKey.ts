import { getId } from "src/engine/values/getId";
import { toPlain } from "src/engine/values/toPlain";
import { toStableJson } from "src/engine/values/toStableJson";
import { PongError } from "src/utils/PongError";

/** An index of Postgres takes no more than 2,704 bytes, and next to a person there are a name and a channel. */
const LONGEST = 500;

/** One text for one person, for example `user:"bob"`. An id can also be an object. */
export const toPersonKey = (who: string, person: unknown) => {
  const plain = toPlain(`The id of this ${who}`, getId(person));

  if (plain === undefined || plain === null) {
    throw new PongError({
      code: "INVALID_DATA",
      message: `This ${who} has no id. Pass { id }`,
    });
  }

  const id = toStableJson(plain);

  if (id.length > LONGEST) {
    throw new PongError({
      code: "INVALID_DATA",
      message: `The id of this ${who} has more than ${LONGEST} characters`,
    });
  }

  return `${who}:${id}`;
};
