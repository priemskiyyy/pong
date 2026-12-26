import { readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitepress";

const { DOCS_SITE_URL: siteUrl, DOCS_BASE_PATH: basePath } = process.env;
const repository = "https://github.com/priemskiyyy/pong";

// GitHub Pages serves a project below its name.
const base = basePath ?? "/pong/";

const description =
  "Notifications for a TypeScript server: describe one once, and Pong sends it by push, email, SMS, Slack or inbox, and explains what came of it.";

// The one list of pages. `scripts/verify-docs.mjs` reads the links in it.
const groups = [
  {
    text: "Start",
    items: [
      { text: "What Pong is", link: "/" },
      { text: "An email in five minutes", link: "/getting-started" },
    ],
  },
  {
    text: "Guide",
    items: [
      { text: "Declare a notification", link: "/guide/notifications" },
      { text: "Send, run and explain", link: "/guide/sending" },
      { text: "Look at it", link: "/guide/previewing" },
      { text: "Test it", link: "/guide/testing" },
      { text: "Change what is live", link: "/guide/changing" },
      { text: "The inbox and the settings", link: "/guide/inbox" },
      { text: "With Effect 4", link: "/guide/effect" },
    ],
  },
  {
    text: "Channels",
    items: [
      { text: "Choose a channel", link: "/channels/" },
      { text: "Resend", link: "/channels/resend" },
      { text: "Expo", link: "/channels/expo" },
      { text: "Chime", link: "/channels/chime" },
      { text: "Twilio", link: "/channels/twilio" },
      { text: "Slack", link: "/channels/slack" },
      { text: "Your own", link: "/channels/your-own" },
    ],
  },
  {
    text: "Running it",
    items: [
      { text: "Postgres", link: "/running/postgres" },
      { text: "The command", link: "/running/command" },
      { text: "OpenTelemetry", link: "/running/opentelemetry" },
      { text: "Trace and Flare", link: "/running/trace-and-flare" },
    ],
  },
  {
    text: "Reference",
    items: [
      { text: "pong", link: "/reference/types/pong" },
      { text: "pong/testing", link: "/reference/types/testing" },
      { text: "pong/development", link: "/reference/types/development" },
      { text: "pong/effect", link: "/reference/types/effect" },
      { text: "pong-react", link: "/reference/types/react" },
      { text: "The adapters", link: "/reference/types/adapters" },
      { text: "Mistakes that do not compile", link: "/reference/mistakes" },
    ],
  },
  {
    text: "Project",
    items: [
      { text: "Verification", link: "/project/verification" },
      { text: "How it works", link: "/project/how-it-works" },
    ],
  },
];

// The skills and the READMEs link to each other on GitHub. Here, each of them is a page.
const HOMES = [
  ["packages/adapters/postgres", "/running/postgres"],
  ["packages/adapters/opentelemetry", "/running/opentelemetry"],
  ["packages/adapters/resend", "/channels/resend"],
  ["packages/adapters/expo", "/channels/expo"],
  ["packages/adapters/chime", "/channels/chime"],
  ["packages/adapters/twilio", "/channels/twilio"],
  ["packages/adapters/slack", "/channels/slack"],
  ["packages/react", "/guide/inbox"],
  ["packages/core/skills/use-with-effect/SKILL.md", "/guide/effect"],
  ["docs/project/verification.md", "/project/verification"],
  ["packages/core/contracts.messages.txt", "/reference/mistakes"],
];

const pageOf = new Map(
  HOMES.flatMap(([path, page]) => [
    [`${repository}/tree/main/${path}`, page],
    [`${repository}/blob/main/${path}`, page],
  ]),
);

const INCLUDE = /<!--@include: (\S+?)(?:#(\w+))?-->/g;

const cutRegion = (source: string, name: string) =>
  source
    .split(`<!-- #region ${name} -->`)[1]
    ?.split(`<!-- #endregion ${name} -->`)[0] ?? "";

/** A page as a reader sees it, with everything that it includes. */
const readPage = async (file: string) => {
  const source = await readFile(file, "utf8");
  const parts: string[] = [];
  let end = 0;

  for (const match of source.matchAll(INCLUDE)) {
    const [whole, path = "", region] = match;
    const included = await readFile(join(dirname(file), path), "utf8");

    parts.push(
      source.slice(end, match.index),
      region === undefined
        ? included.replace(/^---\n[\s\S]*?\n---\n/, "").trim()
        : cutRegion(included, region).trim(),
    );
    end = match.index + whole.length;
  }

  return [...parts, source.slice(end)].join("");
};

/** `llms.txt` lists every page, and `llms-full.txt` has the guides in one file. */
const writeLlmsText = async (from: string, to: string) => {
  const origin = (siteUrl ?? base).replace(/\/$/, "");
  const files = await readdir(from, { recursive: true });
  const index = ["# Pong", "", `> ${description}`, "", "## Pages", ""];
  const full: string[] = [];

  for (const file of files.sort()) {
    if (!file.endsWith(".md") || file.startsWith(".")) {
      continue;
    }

    const text = await readPage(join(from, file));
    const [, title = file] = text.match(/^# (.+)$/m) ?? [];
    const [, says = ""] = text.match(/^description: "(.+)"$/m) ?? [];
    const url = `${origin}/${file.replace(/(?:index)?\.md$/, "")}`;

    index.push(`- [${title.replaceAll("`", "")}](${url}): ${says}`);

    if (!file.startsWith("reference")) {
      full.push(`<!-- ${url} -->\n${text.replace(/^---[\s\S]*?---\n/, "")}`);
    }
  }

  await writeFile(join(to, "llms.txt"), `${index.join("\n")}\n`);
  await writeFile(join(to, "llms-full.txt"), `${full.join("\n---\n\n")}\n`);
};

export default defineConfig({
  base,
  lang: "en-US",
  title: "Pong",
  description,
  cleanUrls: true,
  lastUpdated: true,
  // The page of development().
  ignoreDeadLinks: [/^http:\/\/localhost:4400/],
  head: [
    [
      "link",
      { rel: "icon", type: "image/svg+xml", href: `${base}favicon.svg` },
    ],
    ["meta", { property: "og:type", content: "website" }],
    ["meta", { property: "og:site_name", content: "Pong" }],
    ["meta", { name: "twitter:card", content: "summary" }],
    ["meta", { name: "theme-color", content: "#0f766e" }],
  ],
  ...(siteUrl !== undefined && { sitemap: { hostname: siteUrl } }),
  vite: {
    resolve: {
      alias: { src: fileURLToPath(new URL(".", import.meta.url)) },
    },
  },
  markdown: {
    config: (markdown) => {
      markdown.core.ruler.push("pages", ({ tokens }) => {
        for (const token of tokens.flatMap(({ children }) => children ?? [])) {
          const page = pageOf.get(token.attrGet("href") ?? "");

          if (page !== undefined) {
            token.attrSet("href", page);
          }
        }
      });
    },
  },
  transformHead: ({ pageData }) => {
    const { title, relativePath } = pageData;
    const says = pageData.description || description;

    const head: [string, Record<string, string>][] = [
      ["meta", { property: "og:title", content: title }],
      ["meta", { property: "og:description", content: says }],
    ];

    if (siteUrl === undefined) {
      return head;
    }

    const href = new URL(
      relativePath.replace(/(?:index)?\.md$/, ""),
      `${siteUrl.replace(/\/$/, "")}/`,
    ).href;

    return [
      ...head,
      ["link", { rel: "canonical", href }],
      ["meta", { property: "og:url", content: href }],
    ];
  },
  buildEnd: async ({ srcDir, outDir }) => {
    await writeLlmsText(srcDir, outDir);
  },
  themeConfig: {
    logo: { src: "/favicon.svg", alt: "" },
    socialLinks: [{ icon: "github", link: repository }],
    editLink: { pattern: `${repository}/edit/main/docs/:path` },
    nav: groups,
    sidebar: groups,
    search: { provider: "local" },
    outline: { level: [2, 3] },
    footer: { message: "Released under the MIT License." },
  },
});
