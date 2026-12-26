/** HTML that is safe to show. Only `html` makes it, and it escapes everything that is not. */
export class Markup {
  text;

  constructor(text: string) {
    this.text = text;
  }
}
