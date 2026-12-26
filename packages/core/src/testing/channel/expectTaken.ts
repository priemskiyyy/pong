import type { TestedChannel } from "src/testing/channel/TestedChannel";
import { toText } from "src/testing/channel/toText";
import { expectSame } from "src/testing/store/expectSame";

/** Everybody in this list got their own message, once, and nobody else got one. */
export const expectTaken = (
  { world, provider }: Pick<TestedChannel, "world" | "provider">,
  ids: string[],
) => {
  const taken = provider.listTaken();
  const wanted = world.everybody.filter(({ id }) => ids.includes(id));

  expectSame(
    "who got something, in any order",
    taken.map(({ address }) => toText(address)).sort(),
    wanted.map(({ address }) => toText(address)).sort(),
  );

  for (const { address, title, text } of wanted) {
    const mine = taken.find((one) => toText(one.address) === toText(address));

    // A channel may leave one of the two out.
    if (mine?.text.includes(title) !== true && !mine?.text.includes(text)) {
      throw new Error(
        `The provider got neither the title nor the text for ${toText(address)}\nexpected ${title}, or ${text}\nreceived ${mine?.text}`,
      );
    }
  }
};
