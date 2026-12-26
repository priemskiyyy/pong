import { findWindowEnd } from "src/engine/delivering/findWindowEnd";
import { isStillTrue } from "src/engine/delivering/isStillTrue";
import { replaceGo } from "src/engine/delivering/replaceGo";
import { takePlace } from "src/engine/delivering/takePlace";
import { waitForWindow } from "src/engine/delivering/waitForWindow";
import { getLease } from "src/engine/getLease";
import { getLeaveLock } from "src/engine/getLeaveLock";
import { applyVerdicts } from "src/engine/settling/applyVerdicts";
import { lockWithFollowers } from "src/engine/settling/lockWithFollowers";
import { writeChange } from "src/engine/settling/writeChange";
import type { Engine } from "src/types/internal/Engine";
import type { Prepared } from "src/types/internal/Prepared";
import type { Verdict } from "src/types/internal/Verdict";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoredEntry } from "src/types/StoredEntry";

type Looked = {
  /** What goes to the provider now. */
  leaving: StoredDelivery | null;
  /** What became of the others. */
  entries: StoredEntry[];
};

const GO: Verdict = { status: "go" };

/** Nobody goes, and everybody who could gets this verdict. */
const hold = (prepared: Prepared, verdict: Verdict): Prepared => ({
  ...prepared,
  verdicts: replaceGo(prepared.verdicts, () => verdict),
  ready: null,
});

const NOTHING: Looked = { leaving: null, entries: [] };

/** The last look before the provider, in one transaction with writing down that it leaves. After this, nobody can stop it any more. */
export const lookAgain = async (
  engine: Engine,
  claimed: StoredDelivery,
  prepared: Prepared,
): Promise<Looked> => {
  const { app, store, environment } = engine;
  const { lifecycle } = claimed;

  return store.transaction(async (transaction) => {
    const [current] = await lockWithFollowers(transaction, [claimed]);

    // One after the other for each person, or two workers would both be the last one that a limit lets through. After the deliveries: the app may hold one of them for long, and nothing else may wait for that.
    await transaction.lock(getLeaveLock(claimed));

    const line = prepared.ready?.line ?? null;

    if (line !== null) {
      await transaction.lock(`line ${line}`);
    }

    const now = environment.now();

    if (
      current?.lifecycle.state !== "claimed" ||
      lifecycle.state !== "claimed" ||
      current.lifecycle.lease.id !== lifecycle.lease.id ||
      now >= current.lifecycle.lease.until
    ) {
      return NOTHING;
    }

    if (!(await isStillTrue(app, transaction, current, prepared, now))) {
      await transaction.deliveries.write({
        ...current,
        due: now,
        lifecycle: { state: "pending" },
      });

      return NOTHING;
    }

    const { ids } = environment;
    const lease = getLease(environment, { now, work: "send" });

    const end =
      prepared.ready === null
        ? null
        : await findWindowEnd(app, transaction, current, now);

    if (end !== null) {
      return {
        leaving: null,
        entries: await waitForWindow(
          app,
          transaction,
          { delivery: current, prepared },
          { end, now, ids, lease },
        ),
      };
    }

    // Only now, so that nobody takes a place who does not leave.
    const place =
      line === null
        ? GO
        : await takePlace(app, transaction, current, { line, now });

    const placed = place.status === "go" ? prepared : hold(prepared, place);

    const change = applyVerdicts(current, placed, { ids, lease });

    return {
      leaving: placed.ready === null ? null : (change.deliveries[0] ?? null),
      entries: await writeChange(transaction, current, change, { ids, now }),
    };
  });
};
