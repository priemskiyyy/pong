/** Reads the page again every second and puts in what has changed, so that nobody has to reload it. Without it, every button still works. */
export const SCRIPT = `
document.documentElement.dataset.script = "on";

const parts = () => [...document.querySelectorAll("[data-part]")];
const known = new Map(parts().map((part) => [part.id, part.outerHTML]));
const status = document.getElementById("status");
let sending = Promise.resolve();
let count = 0;

const say = (words) => {
  if (status.textContent !== words) {
    status.textContent = words;
  }
};

const put = (part, fresh) => {
  if (!fresh || known.get(part.id) === fresh.outerHTML) {
    return;
  }

  // Whoever is typing a time is not disturbed. What stands there is what they typed.
  if (part.contains(document.activeElement) && document.activeElement.type === "time") {
    return;
  }

  known.set(part.id, fresh.outerHTML);

  const focused = part.contains(document.activeElement) ? document.activeElement.id : "";

  for (const field of part.querySelectorAll("select")) {
    fresh.querySelector("#" + field.id).value = field.value;
  }

  const { scrollTop } = part;

  part.replaceWith(document.adoptNode(fresh));
  fresh.scrollTop = scrollTop;

  if (focused) {
    const same = document.getElementById(focused);

    (same && !same.disabled ? same : document.getElementById("skip-minutes"))?.focus();
  }
};

const read = async () => {
  try {
    const answer = await fetch(location.href);
    const page = new DOMParser().parseFromString(await answer.text(), "text/html");

    document.title = page.title;

    for (const part of parts()) {
      put(part, page.getElementById(part.id));
    }

    return true;
  } catch {
    say("Your app has stopped. This is how it was.");

    return false;
  }
};

const send = async (url, body) => {
  try {
    const answer = await fetch(url, { method: "POST", body });

    if (!answer.ok) {
      say("That did not work: " + (await answer.text()));

      return;
    }
  } catch {}

  if (await read()) {
    say("");
  }
};

const keepReading = async () => {
  if (!document.hidden && count === 0 && (await read()) && status.textContent.startsWith("Your app")) {
    say("");
  }

  setTimeout(keepReading, 1000);
};

const go = (address) => {
  history.pushState(null, "", address);
  document.querySelector("main").scrollTop = 0;
  read();
};

document.addEventListener("submit", (event) => {
  event.preventDefault();

  const body = new URLSearchParams(new FormData(event.target, event.submitter));

  if (event.target.method === "get") {
    go("/?" + body);

    return;
  }

  count += 1;
  document.body.ariaBusy = "true";

  sending = sending.then(async () => {
    await send(event.target.action, body);
    count -= 1;

    if (count === 0) {
      document.body.ariaBusy = null;
    }
  });
});

document.addEventListener("click", (event) => {
  const link = event.target.closest("a[href^='/?']");

  if (link && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
    event.preventDefault();
    go(link.href);
  }
});

document.addEventListener("change", (event) => {
  if (event.target.form?.method === "get") {
    event.target.form.requestSubmit();
  }
});

addEventListener("popstate", read);
keepReading();
`;
