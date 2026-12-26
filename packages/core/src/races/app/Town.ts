import { TaskHostScheduler } from "@anomaly/tear/host";
import { HeldClock } from "src/engine/time/HeldClock";
import { MINUTE } from "src/engine/time/MINUTE";
import { AppTransaction } from "src/races/app/AppTransaction";
import { createDatabase } from "src/races/app/createDatabase";
import { Jobs } from "src/races/app/Jobs";
import { Nap } from "src/races/app/Nap";
import { Provider } from "src/races/app/Provider";
import { ServerDatabase } from "src/races/app/ServerDatabase";
import { START } from "src/races/app/START";
import { startServer } from "src/races/app/startServer";
import type { Process } from "src/races/types/Process";
import type { ServerName } from "src/races/types/ServerName";

/** An app with a web server and two workers, on one database and one clock. tear decides which of them takes the next step. */
export class Town {
  #clock = new HeldClock(new Date(START));
  #database = createDatabase();
  #ids = 99_999;
  #processes = 0;

  isOver = false;
  isInTrouble = false;
  scheduler = new TaskHostScheduler();
  jobs = new Jobs();
  transaction = new AppTransaction(this.#database);

  provider = new Provider(
    (time) => ((time?.getTime() ?? this.#clock.now()) - START) / MINUTE,
  );

  #shared = {
    clock: this.#clock,
    provider: this.provider,
    isRelevant: (id: string) => {
      if (this.isInTrouble && (id === "a3" || id === "l3")) {
        throw new Error("The app cannot look that up right now");
      }

      return true;
    },
    ids: {
      create: () => {
        this.#ids -= 1;

        // Real ones are random. So these are not sorted in the order in which they were made.
        return `id ${this.#ids}`;
      },
    },
  };

  /** Before every statement of this one, somebody else can come first. */
  #start = (): Process => {
    this.#processes += 1;

    const name = `server ${this.#processes}`;
    const nap = new Nap();
    let isDead = false;

    const check = () => {
      if (isDead) {
        throw new Error("This server is dead");
      }
    };

    const step = async (label: string) => {
      check();
      await nap.pass();
      await this.scheduler.defer(`${name}: ${label}`, check);
    };

    return {
      name,
      world: startServer(
        this.#shared,
        new ServerDatabase(this.#database, step),
        name,
      ),
      job: null,
      nap,
      kill: () => {
        isDead = true;
        nap.end();
        this.provider.abandon(name);
      },
    };
  };

  web = this.#start();

  workers: { [Name in ServerName]: Process } = {
    one: this.#start(),
    two: this.#start(),
  };

  /** Nobody can come first here. It looks, and at the end it does what is left. */
  quiet = startServer(this.#shared, this.#database, "quiet");

  replace = (name: ServerName) => {
    this.workers[name] = this.#start();
  };

  pass = (minutes: number) => {
    this.provider.timeOut();
    this.#clock.moveTo(this.#clock.now() + minutes * MINUTE);

    for (const { name, job } of [this.workers.one, this.workers.two]) {
      if (job?.state === "running") {
        this.provider.delay(name);
      }
    }
  };
}
