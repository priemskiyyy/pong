import { isLetterOf } from "src/development/outbox/isLetterOf";
import type { Letter } from "src/development/types/Letter";
import type { Thrown } from "src/development/types/Thrown";
import { Holds } from "src/engine/planning/Holds";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** Whoever leaves the app running all day does not need all of it. */
const MAX = 500;

/** What the page has to remember by itself, because no store keeps it. The oldest is forgotten first. */
export class Notebook {
  letters: Letter[] = [];
  errors: Thrown[] = [];
  holds = new Holds(MAX);
  #leaving: StoredDelivery[] = [];

  addLeaving = (delivery: StoredDelivery) => {
    this.#leaving = [...this.#leaving, delivery].slice(-MAX);
  };

  addLetter = (letter: Omit<Letter, "delivery">) => {
    const delivery =
      this.#leaving.find((one) => isLetterOf(letter, one)) ?? null;

    this.letters = [...this.letters, { ...letter, delivery }].slice(-MAX);
  };

  addError = (error: Thrown) => {
    this.errors = [...this.errors, error].slice(-MAX);
  };
}
