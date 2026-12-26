import { Markup } from "src/development/page/Markup";

type Value = string | number | Markup | Markup[] | null;

const escape = (text: string) =>
  text.replaceAll(/[&<>"']/g, (character) => `&#${character.codePointAt(0)};`);

const write = (value: Value): string => {
  if (value === null) {
    return "";
  }

  if (value instanceof Markup) {
    return value.text;
  }

  if (Array.isArray(value)) {
    return value.map(write).join("");
  }

  return escape(`${value}`);
};

/** Words stay words, wherever they came from. */
export const html = (parts: TemplateStringsArray, ...values: Value[]) =>
  new Markup(
    parts
      .map((part, index) => `${part}${write(values[index] ?? null)}`)
      .join(""),
  );
