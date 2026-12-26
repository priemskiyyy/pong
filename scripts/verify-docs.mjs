import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { packages, workspace } from "./packages.mjs";

// Reads the built site and its sources, and says what is not true any more: a page that nobody links, an anchor that is gone, a test or a script that has another name, the version of an SDK that is no longer the one in the package.

const docs = path.join(workspace, "docs");
const site = path.join(docs, ".vitepress/dist");
const BASE = "/pong/";
const LAWS = 22;

const failures = [];
const read = (...parts) => readFileSync(path.join(...parts), "utf8");

if (!existsSync(site)) {
  console.error('There is no site yet. Run "pnpm build:docs" first.');
  process.exit(1);
}

const list = (directory, extension) =>
  readdirSync(directory, { recursive: true })
    .filter((file) => file.endsWith(extension) && !file.startsWith("."))
    .sort();

const pages = list(docs, ".md");

// Every page is in the sidebar. That the sidebar has no dead link is a job of the anchors below.
const linked = new Set(
  [...read(docs, ".vitepress/config.ts").matchAll(/link: "\/([^"]*)"/g)].map(
    ([, link]) => {
      if (link === "" || link.endsWith("/")) {
        return `${link}index.md`;
      }

      return `${link}.md`;
    },
  ),
);

for (const page of pages) {
  if (!linked.has(page)) {
    failures.push(`docs/${page}: no link in docs/.vitepress/config.ts`);
  }

  if (!/^---\ndescription: ".{20,}"\n/.test(read(docs, page))) {
    failures.push(`docs/${page}: it has to begin with a description`);
  }

  // VitePress says nothing if it cannot find one, and the page is empty.
  for (const [, file, region] of read(docs, page).matchAll(
    /<!--\s*@include:\s*([^\s#]+)(?:#([\w-]+))?\s*-->/g,
  )) {
    const source = path.join(docs, path.dirname(page), file);

    if (
      !existsSync(source) ||
      (region !== undefined &&
        !read(source).includes(`<!-- #region ${region} -->`))
    ) {
      failures.push(`docs/${page}: it includes ${file}, and that is not there`);
    }
  }
}

// VitePress finds a page that is missing, but not an anchor.
const built = new Map(
  list(site, ".html").map((file) => [file, read(site, file)]),
);

const toFile = (pathname) => {
  if (pathname === "" || pathname.endsWith("/")) {
    return `${pathname}index.html`;
  }

  return `${pathname}.html`;
};

for (const [file, html] of built) {
  for (const [, href] of html.matchAll(/<a [^>]*?href="([^"]+)"/g)) {
    const { origin, pathname, hash } = new URL(
      href.replaceAll("&amp;", "&"),
      `https://pong.example${BASE}${file.replace(/(?:index)?\.html$/, "")}`,
    );

    if (origin !== "https://pong.example" || file === "404.html") {
      continue;
    }

    const target = built.get(toFile(pathname.slice(BASE.length)));

    if (target === undefined) {
      failures.push(`${file}: ${href} is no page`);
      continue;
    }

    const id = decodeURIComponent(hash.slice(1));

    if (id !== "" && !target.includes(`id="${id}"`)) {
      failures.push(`${file}: ${href} has no such anchor`);
    }
  }
}

// Every law names a test, and the test is there.
const tests = packages
  .flatMap(({ directory }) =>
    list(path.join(workspace, directory, "src"), ".test.ts").map((file) =>
      read(workspace, directory, "src", file),
    ),
  )
  .concat(read(workspace, "packages/core/src/laws/news.test.tsx"))
  .join("\n");

const laws = [
  ...read(docs, "project/how-it-works.md").matchAll(
    /^\| (\d+)\. .+?\| `(.+?)` +\|$/gm,
  ),
];

if (
  laws.map(([, number]) => number).join() !==
  Array.from({ length: LAWS }, (_, index) => index + 1).join()
) {
  failures.push(`docs/project/how-it-works.md: it has to list ${LAWS} laws`);
}

for (const [, number, name] of laws) {
  if (!tests.includes(`"${name}"`)) {
    failures.push(
      `docs/project/how-it-works.md: law ${number} names a test that is gone: ${name}`,
    );
  }
}

// Every check is explained, and every command exists.
const verification = read(docs, "project/verification.md");
const { scripts } = JSON.parse(read(workspace, "package.json"));

const checks = [
  ...read(workspace, "scripts/check.mjs").matchAll(
    /"((?:lint|test|verify|build):[\w:]+)"/g,
  ),
].map(([, name]) => name);

for (const name of checks) {
  if (!new RegExp(`\`(?:pnpm )?${name}\``).test(verification)) {
    failures.push(`docs/project/verification.md: nobody explains ${name}`);
  }
}

for (const [, name] of verification.matchAll(
  /`(?:pnpm )?((?:lint|test|verify|build|run):[\w:]+)`/g,
)) {
  if (scripts[name] === undefined) {
    failures.push(`docs/project/verification.md: there is no script ${name}`);
  }
}

// The versions that each package takes, as its manifest says. All of them take the same core, so that stands there once.
const lines = read(docs, "channels/index.md").split("\n");

for (const { manifest } of packages) {
  const { name, peerDependencies } = manifest;
  const row = lines.find((line) => line.includes(`\`${name}\``)) ?? "";

  const missing = Object.entries(peerDependencies).filter(([peer, range]) => {
    const stated = `\`${peer}\` \`${range.replaceAll("|", "\\|")}\``;

    if (peer === "@priemskiyyy/pong") {
      return !lines.some((line) => line.includes(stated));
    }

    return !row.includes(stated);
  });

  failures.push(
    ...missing.map(
      ([peer, range]) =>
        `docs/channels/index.md: ${name} takes ${peer} ${range}`,
    ),
  );
}

// The versions that the tests ran with. Each is pinned in a manifest, and the page has to follow it.
const TRIED = [
  ["resend", "packages/adapters/resend", ["resend"]],
  ["expo", "packages/adapters/expo", ["expo-server-sdk"]],
  ["twilio", "packages/adapters/twilio", ["twilio"]],
  ["slack", "packages/adapters/slack", ["@slack/web-api"]],
  [
    "opentelemetry",
    "packages/adapters/opentelemetry",
    ["@opentelemetry/sdk-trace"],
  ],
  ["trace-and-flare", ".", ["@priemskiyyy/trace", "@priemskiyyy/flare"]],
  ["inbox", ".", ["react"]],
  [
    "postgres",
    "packages/adapters/postgres",
    ["pg", "postgres", "drizzle-orm", "@effect/sql-pg"],
  ],
];

const [, tried = ""] = verification.split("## Each provider");

for (const [page, directory, names] of TRIED) {
  const row =
    tried
      .split("\n")
      .find((line) => line.startsWith("|") && line.includes(`/${page})`)) ?? "";

  const { devDependencies } = JSON.parse(
    read(workspace, directory, "package.json"),
  );

  for (const name of names) {
    const [major, minor] = devDependencies[name].split(".");

    if (!new RegExp(`\\b${major}\\.${minor}\\b`).test(row)) {
      failures.push(
        `docs/project/verification.md: the tests of ${page} run with ${name} ${devDependencies[name]}`,
      );
    }
  }
}

for (const page of pages) {
  // Something that somebody wanted to fill in later.
  const [open] =
    read(docs, page).match(/\b(?:[A-Z]+_RESULT|TODO|TBD|FIXME|XXX)\b/) ?? [];

  if (open !== undefined) {
    failures.push(`docs/${page}: nobody filled in ${open}`);
  }

  // A number of tests is wrong after the next change.
  const [counted] =
    read(docs, page).match(
      /\b\d[\d,]*\+? (?:tests?|laws|bugs|snippets|examples)\b/,
    ) ?? [];

  if (counted !== undefined) {
    failures.push(`docs/${page}: "${counted}" is only true today`);
  }
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log(
  `${pages.length} pages: every link, anchor, test, command and version in them exists.`,
);
