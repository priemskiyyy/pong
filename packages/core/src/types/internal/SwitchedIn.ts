/** Every channel that has a switch somewhere in `each`. */
export type SwitchedIn<Each> = {
  [Feature in keyof Each]: {
    [Name in keyof Each[Feature]]: keyof Each[Feature][Name];
  }[keyof Each[Feature]];
}[keyof Each];
