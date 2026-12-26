import { getNotification } from "src/engine/getNotification";
import type { Variant } from "src/examples/types/Variant";
import { listVariants } from "src/examples/variants/listVariants";
import { lockExample } from "src/lock/lockExample";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Example } from "src/types/internal/Example";

type Written = { label: string; example: Example };

/** The variant as somebody would write it, with the secrets of the example that it comes from. */
const writeVariant = (
  { label, example: { data, loaded = {} } }: Written,
  variant: Variant,
): Written => {
  const { secrets } = variant.example;

  const kept = Object.entries(data).filter(([field]) =>
    secrets.includes(field),
  );

  return {
    label: `${label} ${variant.label}`,
    example: {
      data: { ...variant.example.data, ...Object.fromEntries(kept) },
      loaded,
    },
  };
};

/** Examples that nobody wrote, for what the schemas let an app leave out. All of the given ones have to be valid. */
export const listUnwritten = async (
  app: AppImplementation,
  name: string,
  written: Written[],
): Promise<Written[]> => {
  const locked = await Promise.all(
    written.map(({ example }) => lockExample(app, name, example)),
  );

  const variants = await listVariants(getNotification(app, name), locked);

  return variants.flatMap((variant) => {
    const one = written[variant.index];

    if (one === undefined) {
      return [];
    }

    return [writeVariant(one, variant)];
  });
};
