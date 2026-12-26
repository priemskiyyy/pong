import type { InboxItem } from "@priemskiyyy/pong";
import { Copy } from "src/remote/Copy";
import { joinPages } from "src/remote/joinPages";
import { markSeen } from "src/remote/markSeen";
import { readInboxPage } from "src/remote/readInboxPage";
import type { Session } from "src/remote/Session";
import { toError } from "src/remote/toError";
import type { InboxView } from "src/types/InboxView";
import type { Copied } from "src/types/internal/Copied";
import type { InboxPage } from "src/types/internal/InboxPage";
import type { Seen } from "src/types/internal/Seen";
import type { More } from "src/types/More";

const PAGE = 20;
/** The server gives no more at once. */
const MOST = 100;

type Older =
  | { status: "ready" }
  | { status: "loading" }
  | { status: "failed"; error: Error };

/** The inbox of whoever is signed in. */
export class Inbox {
  #session: Session;
  #open: (link: string) => unknown;
  #copy: Copy<InboxPage, InboxView>;
  /** What is on its way to the server, and on the screen already. */
  #seen: Seen[] = [];
  #older: Older = { status: "ready" };
  #changes = 0;

  constructor(session: Session, open: (link: string) => unknown) {
    this.#session = session;
    this.#open = open;
    this.#copy = new Copy({
      ask: this.#ask,
      join: joinPages,
      show: (state) => this.#show(state),
      clear: () => {
        this.#older = { status: "ready" };
      },
    });
    session.add({ forget: this.#forget, fail: this.#fail });
  }

  subscribe = (handleChange: () => void) => this.#copy.subscribe(handleChange);
  getView = () => this.#copy.getView();
  refresh = () => this.#copy.refresh();

  #ask = (known: InboxPage | null, isWanted: () => boolean) => {
    const shown = known?.items.length ?? 0;
    const max = Math.min(Math.max(shown, PAGE), MOST);

    return this.#session.ask(`show=inbox&max=${max}`, {
      read: readInboxPage,
      isWanted,
    });
  };

  #forget = () => {
    this.#seen = [];
    this.#copy.forget();
  };

  #fail = (error: Error) => {
    this.#seen = [];
    this.#copy.fail(error);
  };

  #show = (state: Copied<InboxPage>): InboxView => {
    if (state.status === "loading") {
      return state;
    }

    if (state.status === "failed") {
      return { ...state, retry: this.#copy.retry };
    }

    const { person } = state.value;
    const { items, unseen, more } = this.#seen.reduce(markSeen, state.value);
    const [newest] = items;

    return {
      status: "ready",
      items: items.map((item) => ({
        ...item,
        open: () => this.#openItem(person, item),
      })),
      unseen: {
        count: unseen.count,
        clear: () => {
          if (newest !== undefined && unseen.count > 0) {
            this.#see(person, { which: "all", until: { id: newest.id } });
          }
        },
      },
      more: this.#showMore(more),
    };
  };

  #showMore = (more: boolean): More => {
    if (!more) {
      return { status: "none" };
    }

    const older = this.#older;

    if (older.status === "loading") {
      return older;
    }

    if (older.status === "failed") {
      return { ...older, retry: this.#load };
    }

    return { ...older, load: this.#load };
  };

  #openItem = (person: string, item: InboxItem) => {
    // First, because the link may replace the whole page.
    if (item.seen === null) {
      this.#see(person, { which: { id: item.id } });
    }

    this.#open(item.link);
  };

  #see = (person: string, seen: Seen) => {
    this.#seen = [...this.#seen, seen];
    this.#copy.publish();
    this.#session
      .send(person, { type: "seen", ...seen })
      .then(({ status }) => this.#settle(seen, status === "saved"))
      .catch(this.#fail);
  };

  #settle = (seen: Seen, isSaved: boolean) => {
    // Somebody else has signed in since then.
    if (!this.#seen.includes(seen)) {
      return;
    }

    this.#seen = this.#seen.filter((one) => one !== seen);
    this.#changes += 1;
    this.#copy.change((known) => {
      if (!isSaved) {
        return known;
      }

      return markSeen(known, seen);
    });
    this.#copy.refresh();
  };

  #load = () => {
    if (this.#older.status !== "loading") {
      this.#loadOlder().catch(this.#fail);
    }
  };

  #loadOlder = async (): Promise<void> => {
    const last = this.#copy.read()?.items.at(-1);

    if (last === undefined) {
      return;
    }

    const older: Older = { status: "loading" };
    const changes = this.#changes;
    const isWanted = () => this.#older === older;

    this.#older = older;
    this.#copy.publish();

    try {
      const page = await this.#session.ask(
        `show=inbox&max=${PAGE}&before=${encodeURIComponent(last.id)}`,
        { read: readInboxPage, isWanted },
      );

      if (!isWanted()) {
        return;
      }

      // The list has moved on in the meantime, and this page belongs below another one.
      if (
        this.#copy.read()?.items.at(-1)?.id !== last.id ||
        this.#changes !== changes
      ) {
        return this.#loadOlder();
      }

      this.#older = { status: "ready" };
      this.#copy.extend((known) => ({
        ...known,
        items: [...known.items, ...page.items],
        more: page.more,
      }));
    } catch (error) {
      if (isWanted()) {
        this.#older = { status: "failed", error: toError(error) };
        this.#copy.publish();
      }
    }
  };
}
