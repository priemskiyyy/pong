export type Phone = "ring1" | "ring2";

const FATES: { [Name in Phone]: string } = { ring1: "012345", ring2: "0123" };

/** What the provider says about a push when it is asked later. The first letter of the id decides, so that the judge knows it as well. */
export const getFate = (phone: Phone, thing: string) => {
  const [letter = ""] = thing;

  if (letter === "f") {
    return "nobody knows yet";
  }

  if (letter === "e") {
    return "nobody will ever know";
  }

  if (FATES[phone].includes(letter)) {
    return "gone";
  }

  return "arrived";
};
