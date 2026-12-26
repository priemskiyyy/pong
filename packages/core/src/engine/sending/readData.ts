import { getVault } from "src/engine/getVault";
import { readInput } from "src/engine/sending/readInput";
import { compare } from "src/engine/values/compare";
import { hashText } from "src/engine/values/hashText";
import { toStableJson } from "src/engine/values/toStableJson";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { JsonObject } from "src/types/internal/JsonObject";
import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";
import type { Values } from "src/types/internal/Values";

/** Checks what was passed, and turns it into what is stored. The key says which messages are the same, and secrets are never part of it. */
export const readData = async (
  app: AppImplementation,
  { fields, unique, group }: NotificationImplementation,
  input: Values,
) => {
  const open: JsonObject = {};
  const sealed: JsonObject = {};
  const parsed: Values = {};

  for (const [name, field] of fields) {
    const read = await readInput(name, field, input[name]);

    if (field.type !== "secret") {
      parsed[name] = read.parsed;
    }

    if (read.plain !== undefined && field.type === "secret") {
      sealed[name] = await getVault(app).seal(JSON.stringify(read.plain));
    }

    if (read.plain !== undefined && field.type !== "secret") {
      open[name] = read.plain;
    }
  }

  const same =
    unique === null
      ? `data ${toStableJson(open)}`
      : `unique ${compare("unique", unique(parsed))}`;

  return {
    data: { ...open, ...sealed },
    key: await hashText(same),
    group:
      group === null
        ? null
        : await hashText(compare("group.by", group.by(parsed))),
  };
};
