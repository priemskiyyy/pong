import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { random } from "src/runs/random";
import { sleep } from "src/runs/sleep";

const SERVER = fileURLToPath(new URL("server.mjs", import.meta.url));

/** The servers. All but the last are killed again and again, and the last one is frozen for longer than anybody waits for it. */
export class Herd {
  #environment;
  #servers;
  #isOver = false;

  counts = { kills: 0, naps: 0 };
  violations: string[] = [];

  constructor(size: number, environment: { [name: string]: string }) {
    this.#environment = { ...process.env, ...environment };
    this.#servers = Array.from({ length: size }, () => this.#start());
  }

  /** Until somebody says that it is over. */
  disturb = async () => {
    await Promise.all([this.#kill(), this.#freeze()]);
  };

  calmDown = () => {
    this.#isOver = true;
  };

  end = () => {
    for (const server of this.#servers) {
      server.kill("SIGKILL");
    }
  };

  #start = () => {
    const server = spawn(process.execPath, [SERVER], {
      env: this.#environment,
      stdio: ["ignore", "inherit", "inherit", "ipc"],
    });

    server.on("exit", (code) => {
      if (code !== null) {
        this.violations.push("a server ended by itself");
      }
    });

    return server;
  };

  #kill = async () => {
    while (!this.#isOver) {
      await sleep(300 + random(900));

      const index = random(this.#servers.length - 1);

      this.#servers[index]?.kill("SIGKILL");
      this.#servers[index] = this.#start();
      this.counts.kills += 1;
    }
  };

  /** Every second time for longer than the history lasts here, and soon again. */
  #freeze = async () => {
    const server = this.#servers.at(-1);

    while (!this.#isOver) {
      const isLong = this.counts.naps % 2 === 0;

      await sleep(20 + random(300));
      server?.kill("SIGSTOP");
      await sleep(isLong ? 2_100 + random(1_500) : 200 + random(900));
      server?.kill("SIGCONT");
      this.counts.naps += 1;
    }
  };
}
