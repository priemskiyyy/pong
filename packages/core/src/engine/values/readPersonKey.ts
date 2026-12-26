/** The way back from `toPersonKey`. */
export const readPersonKey = (person: string) => {
  const end = person.indexOf(":");
  const id: unknown = JSON.parse(person.slice(end + 1));

  return { who: person.slice(0, end), id };
};
