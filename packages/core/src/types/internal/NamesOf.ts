/** `"chat.newMessage"`: the name that is stored. */
export type NamesOf<Features> = {
  [Feature in keyof Features & string]: `${Feature}.${keyof Features[Feature] &
    string}`;
}[keyof Features & string];
