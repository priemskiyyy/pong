import type { ProviderRequest } from "src/races/types/ProviderRequest";

const UNTAKEN = /^(?:dropped|skipped|failed): /;
const REFUSED = /^(?:failed: refused|dropped: seen|dropped: cancelled)$/;
const UNWANTED = /^(?:failed: unwanted|dropped: seen|dropped: cancelled)$/;
const SUBMITTED = /^submitted$/;
const UNKNOWN = /^indeterminate: (?:crashed|timeout)$/;

/** What a provider said that has certainly not taken it. */
const toSaid = (
  requests: ProviderRequest[],
  { answer, isUnwanted }: ProviderRequest,
) => {
  if (answer === "refused" && isUnwanted) {
    return UNWANTED;
  }

  if (answer === "refused") {
    return REFUSED;
  }

  if (requests.every((one) => one.answer === "busy")) {
    return UNTAKEN;
  }

  return UNKNOWN;
};

/** What Pong may say about a message at the end, after these requests about it. Whatever came at the same time leaves more than one honest answer. */
export const toHonest = (
  requests: ProviderRequest[],
  { hasSlept }: { hasSlept: boolean },
) => {
  const last = requests.at(-1);

  if (last === undefined && hasSlept) {
    // It fell asleep right before the request, and nobody else can know that.
    return [UNTAKEN, UNKNOWN];
  }

  if (last === undefined) {
    return [UNTAKEN];
  }

  // Requests with the same key are one and the same for the provider.
  const same = requests.filter(({ key }) => key === last.key);

  const known = same.flatMap(({ told }) =>
    told.flatMap(({ status, isKnown }) => {
      if (!isKnown) {
        return [];
      }

      return [status];
    }),
  );

  // It bounced, and they want no more of it, in whatever order somebody said so.
  if (known.includes("address-gone") && known.includes("complained")) {
    return [/^failed: unwanted$/];
  }

  const failures = known.filter((status) => status !== "delivered");

  if (failures.length > 0) {
    return failures.map((status) => new RegExp(`^failed: ${status}$`));
  }

  if (known.length > 0) {
    return [/^delivered$/];
  }

  const yes = same.filter(({ answer }) => answer === "yes");

  if (yes.some(({ heard }) => heard !== "perhaps")) {
    return [SUBMITTED];
  }

  if (yes.length > 0) {
    return [SUBMITTED, UNKNOWN];
  }

  const said = toSaid(same, last);

  // After the lease, somebody else may have given it up already.
  if (said !== UNKNOWN && same.some(({ heard }) => heard !== "in time")) {
    return [said, UNKNOWN];
  }

  return [said];
};
