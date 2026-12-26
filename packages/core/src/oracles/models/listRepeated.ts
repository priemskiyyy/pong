import { findLife } from "src/oracles/models/findLife";
import { findRequests } from "src/oracles/models/findRequests";
import { findSameKey } from "src/oracles/models/findSameKey";
import { findTickets } from "src/oracles/models/findTickets";
import { isDoubt } from "src/oracles/models/isDoubt";
import type { PastWorld } from "src/oracles/types/PastWorld";
import type { ProviderRequest } from "src/oracles/types/ProviderRequest";

/** The email provider of the app remembers a key for a day. The last tenth of it is not used, because its clock is not ours. */
const REMEMBERED = 0.9 * 24 * 60;

/** Everything that has to be the same if a request is tried again. */
const getFrozen = ({
  address,
  notification,
  ids,
  count,
  title,
  text,
  expires,
}: ProviderRequest) => ({
  address,
  notification,
  ids,
  count,
  title,
  text,
  expires,
});

/** For every request: who may get it although the same message left before, and what it has to look like if it is tried again. */
export const listRepeated = (past: PastWorld) =>
  past.log.requests.map((request) => {
    const { channel, ids, time, event, number } = request;
    const same = findSameKey(past, request);
    const [first] = same;

    /** Did the app ask for it by hand, after it did not work? */
    const isWished = (id: string, last: ProviderRequest) => {
      const failure = past.log.confirmed.find(
        ({ request, status }) =>
          request === last.number && status !== "delivered",
      );

      const known = isDoubt(last) ? last.event : failure?.event;

      const tickets =
        findLife(past, request, id)?.tickets.filter(
          (ticket) =>
            ticket.type === "by hand" &&
            ticket.channel === channel &&
            known !== undefined &&
            ticket.event > known &&
            ticket.event < event,
        ) ?? [];

      return tickets.length > 0;
    };

    const isStillWanted = ids.some((id) => {
      const life = findLife(past, request, id);

      return life !== null && findTickets(life, channel, event).length > 0;
    });

    return {
      request,
      /** Nobody of these got it already, as far as anybody can know. */
      fresh: ids.filter((id) => {
        const life = findLife(past, request, id);

        const last = (life === null ? [] : findRequests(past, life, channel))
          .filter(
            (one) =>
              one.number < number &&
              (one.answer === "submitted" || isDoubt(one)),
          )
          .at(-1);

        return (
          last === undefined ||
          (last.key === request.key && isDoubt(last)) ||
          isWished(id, last)
        );
      }),
      frozen: getFrozen(first ?? request),
      isKeyFree:
        first === undefined ||
        (channel === "email" &&
          isDoubt(first) &&
          isStillWanted &&
          time < first.time + REMEMBERED &&
          time < first.expires &&
          same.every((one) => isDoubt(one) || one.answer === "busy")),
    };
  });
