import { spawn, spawnSync } from "node:child_process";
import {
  chownSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { userInfo } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Runs a command against a Postgres server of its own: a new cluster in .artifacts, reached by a socket only,
// with no TCP port to collide with another server. The command gets PGHOST, PGUSER, PGDATABASE and
// PONG_STORE=postgres, which makes Vitest run the laws on it. The cluster is stopped and removed when it ends,
// pass or fail. Postgres refuses to run as root, so as root the server's own commands run as the `postgres` user.
//
// node scripts/with-postgres.mjs -- vitest run

const workspace = fileURLToPath(new URL("..", import.meta.url));
const separator = process.argv.indexOf("--");
const command = separator === -1 ? [] : process.argv.slice(separator + 1);

if (command.length === 0) {
  console.error("with-postgres: give the command after --");
  process.exit(2);
}

// PONG_POSTGRES_BIN names the folder of initdb and pg_ctl; else the newest Debian folder; else the PATH.
const findTools = () => {
  if (process.env.PONG_POSTGRES_BIN !== undefined) {
    return process.env.PONG_POSTGRES_BIN;
  }

  const debian = "/usr/lib/postgresql";

  if (!existsSync(debian)) {
    return "";
  }

  const newest = readdirSync(debian)
    .filter((name) => /^\d+$/u.test(name))
    .toSorted((a, b) => Number.parseInt(b, 10) - Number.parseInt(a, 10))
    .at(0);

  return newest === undefined ? "" : path.join(debian, newest, "bin");
};

const bin = findTools();
const asRoot = userInfo().uid === 0;
const artifacts = path.join(workspace, ".artifacts");

mkdirSync(artifacts, { recursive: true });

const home = mkdtempSync(path.join(artifacts, "postgres-"));
const data = path.join(home, "data");
// The path of a socket has at most 103 characters on macOS. So it does not begin with the path of the repository, and not with TMPDIR, which can be long too.
const sockets = mkdtempSync("/tmp/pong-");

if (asRoot) {
  const owner = spawnSync("id", ["-u", "postgres"], { encoding: "utf8" });

  if (owner.status !== 0) {
    console.error(
      "with-postgres: running as root needs a postgres user to run the server",
    );
    process.exit(2);
  }

  const group = spawnSync("id", ["-g", "postgres"], { encoding: "utf8" });

  for (const folder of [home, sockets]) {
    chownSync(
      folder,
      Number.parseInt(owner.stdout, 10),
      Number.parseInt(group.stdout, 10),
    );
  }
}

const find = (tool) => (bin === "" ? tool : path.join(bin, tool));

const knows = (tool, option) =>
  (
    spawnSync(find(tool), ["--help"], { encoding: "utf8" }).stdout ?? ""
  ).includes(option);

const server = (tool, args) => {
  const program = find(tool);

  const [file, ...rest] = asRoot
    ? ["runuser", "-u", "postgres", "--", program, ...args]
    : [program, ...args];

  const result = spawnSync(file, rest, { encoding: "utf8" });

  if (result.status !== 0) {
    throw new Error(
      `with-postgres: ${tool} failed (${result.error?.message ?? `exit ${result.status}`})\n${result.stdout ?? ""}${result.stderr ?? ""}`,
    );
  }
};

// Durability settings are off: a test cluster is thrown away, and they make each commit wait for the disk.
const settings = [
  `-k ${sockets}`,
  "-c listen_addresses=''",
  // Every law has a database of its own.
  "-c max_connections=500",
  "-c fsync=off",
  "-c synchronous_commit=off",
  "-c full_page_writes=off",
  // Every new database is written into the log as well, and by itself Postgres keeps up to a gigabyte of that.
  "-c max_wal_size=128MB",
].join(" ");

// A database many servers have sorts text by a language's rules, where `a` comes before `B`; Pong must not lean on the order of code points.
// Postgres 14 cannot do that for a whole cluster.
const sorting = knows("initdb", "--icu-locale")
  ? ["--locale-provider=icu", "--icu-locale=en-US"]
  : [];

let code;

try {
  server("initdb", [
    "-D",
    data,
    "-A",
    "trust",
    "-U",
    "pong",
    "-E",
    "UTF8",
    "--locale=C.UTF-8",
    ...sorting,
    "--no-instructions",
  ]);
  server("pg_ctl", [
    "-D",
    data,
    "-o",
    settings,
    "-l",
    path.join(home, "log"),
    "-w",
    "start",
  ]);

  try {
    const [file, ...args] = command;

    const run = spawn(file, args, {
      stdio: "inherit",
      env: {
        ...process.env,
        PGHOST: sockets,
        PGUSER: "pong",
        PGDATABASE: "postgres",
        PONG_STORE: "postgres",
      },
    });

    // A signal that ends this script, as `timeout` sends, ends the command first, so the cluster is still stopped.
    for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
      process.on(signal, () => run.kill(signal));
    }

    code = await new Promise((resolve) => {
      run.on("error", () => resolve(1));
      run.on("close", (status) => resolve(status ?? 1));
    });
  } finally {
    server("pg_ctl", ["-D", data, "-m", "fast", "-w", "stop"]);
  }
} finally {
  for (const folder of [home, sockets]) {
    rmSync(folder, { recursive: true, force: true });
  }
}

process.exit(code);
