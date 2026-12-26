import type { Town } from "src/races/app/Town";
import type { Process } from "src/races/types/Process";
import type { ProviderRequest } from "src/races/types/ProviderRequest";

/** The webhook of a provider. If nobody knows the message yet, it comes again later. */
export const tell = async (
  { provider }: Pick<Town, "provider">,
  { world }: Pick<Process, "world">,
  request: ProviderRequest,
  told: ProviderRequest["told"][number],
) => {
  const { status } = await world.confirm[request.channel](
    { id: provider.getReceipt(request) },
    { status: told.status },
  );

  told.isKnown = status === "recorded";

  return status;
};
