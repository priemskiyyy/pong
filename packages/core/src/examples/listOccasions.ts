import { listUnwritten } from "src/examples/listUnwritten";
import { readExample } from "src/examples/readExample";
import type { Occasion } from "src/examples/types/Occasion";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Example } from "src/types/internal/Example";
import type { Going } from "src/types/internal/Going";

type Members = [Going, ...Going[]];

const readOccasion = async (
  app: AppImplementation,
  name: string,
  { label, example }: { label: string; example: Example },
): Promise<Occasion> => {
  try {
    const going = await readExample(app, name, example);

    return { status: "valid", label, example, going: [going] };
  } catch (error) {
    return { status: "invalid", label, example, error };
  }
};

/** Every example alone, then what the schemas let an app leave out of them, and then those of one group together. A group of one gets it twice, because its words change with the second. */
export const listOccasions = async (
  app: AppImplementation,
  name: string,
  examples: Example[],
): Promise<Occasion[]> => {
  const read = await Promise.all(
    examples.map((example, index) =>
      readOccasion(app, name, { label: `example ${index + 1}`, example }),
    ),
  );

  const unwritten = await listUnwritten(
    app,
    name,
    read.filter(({ status }) => status === "valid"),
  );

  const groups = new Map<string, { example: Example; members: Members }>();

  for (const occasion of read) {
    if (occasion.status === "invalid") {
      continue;
    }

    const { example, going } = occasion;
    const [one] = going;
    const { group } = one.stored;

    if (group !== null) {
      const known = groups.get(group);

      groups.set(group, {
        example: known?.example ?? example,
        members: [...(known?.members ?? []), one],
      });
    }
  }

  return [
    ...read,
    ...(await Promise.all(
      unwritten.map((one) => readOccasion(app, name, one)),
    )),
    ...[...groups.values()].map(({ example, members }): Occasion => {
      const [first, ...others] = members;

      const going: Members = others.length === 0 ? [first, first] : members;

      return {
        status: "valid",
        label: `${going.length} together`,
        example,
        going,
      };
    }),
  ];
};
