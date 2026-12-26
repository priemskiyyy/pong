import {
  ParentBasedSampler,
  TraceIdRatioBasedSampler,
} from "@opentelemetry/sdk-trace";
import { isInside } from "src/testing/isInside.fixture";
import { startApp } from "src/testing/startApp.fixture";
import { startTracing } from "src/testing/startTracing.fixture";
import { afterEach, expect, test } from "vitest";

const bob = { id: "bob" };
const ann = { id: "ann" };
const anyId: unknown = expect.any(String);
const none = { tx: "none" } satisfies { tx: "none" };

const tracings: ReturnType<typeof startTracing>[] = [];

const start = (options?: Parameters<typeof startTracing>[0]) => {
  const tracing = startTracing(options);

  tracings.push(tracing);

  return tracing;
};

afterEach(async () => {
  for (const { stop } of tracings.splice(0)) {
    await stop();
  }
});

test("a worker hands over what a request sent: both are one trace, and the call to the provider is inside", async () => {
  const { request, find } = start();
  const { notify, worker } = startApp();

  const queued = await request("POST /pay", () =>
    notify.shop.paid({ to: bob, order: "o1" }, none),
  );

  // The worker is somebody else, with a trace of its own.
  await request("GET /cron", () => worker.run());

  const paid = find("pong post shop.paid");

  expect(isInside(paid, find("POST /pay"))).toBe(true);
  expect(isInside(find("POST"), paid)).toBe(true);
  expect(paid.parentSpanContext?.isRemote).toBe(true);
  expect(paid.attributes).toEqual({
    "pong.channel": "post",
    "pong.notification": "shop.paid",
    "pong.kind": "activity",
    "pong.delivery.id": anyId,
    "pong.message.id": "id" in queued ? queued.id : null,
    "pong.message.count": 1,
    "pong.address.count": 1,
    "pong.tries": 0,
    "pong.reply": "submitted",
  });
});

test("nobody follows the code that sends: the delivery is a trace of its own, and not a part of whatever runs the worker", async () => {
  const { request, find } = start();
  const { notify, worker } = startApp();

  await notify.shop.paid({ to: bob, order: "o1" }, none);
  await request("GET /cron", () => worker.run());

  expect(find("pong post shop.paid").parentSpanContext).toBeUndefined();
});

test("a group speaks for three requests: it belongs to the newest, and names the others", async () => {
  const { request, find } = start();
  const { notify, worker } = startApp();

  for (const order of ["o1", "o2", "o3"]) {
    await request(`POST /${order}`, () =>
      notify.shop.sold({ to: bob, order }, none),
    );
  }

  await worker.run();

  const sold = find("pong post shop.sold");

  expect(isInside(sold, find("POST /o3"))).toBe(true);
  expect(sold.links.map(({ context }) => context.spanId)).toEqual([
    find("POST /o2").spanContext().spanId,
    find("POST /o1").spanContext().spanId,
  ]);
  expect(sold.attributes["pong.message.count"]).toBe(3);
});

test("one request sends to somebody three times: it is not named again next to itself", async () => {
  const { request, find } = start();
  const { notify, worker } = startApp();

  await request("POST /import", async () => {
    for (const order of ["o1", "o2", "o3"]) {
      await notify.shop.sold({ to: bob, order }, none);
    }
  });
  await worker.run();

  expect(find("pong post shop.sold").links).toEqual([]);
});

test("a batch is one call for two requests: each has its delivery, and both name the batch that the call is in", async () => {
  const { request, read, find } = start();
  const { notify, worker } = startApp();

  await request("POST /bob", () =>
    notify.shop.letter({ to: bob, order: "o1" }, none),
  );
  await request("POST /ann", () =>
    notify.shop.letter({ to: ann, order: "o1" }, none),
  );
  await request("GET /cron", () => worker.run());

  const batch = find("pong letter batch");

  const letters = read().filter(
    ({ name }) => name === "pong letter shop.letter",
  );

  expect(batch.parentSpanContext).toBeUndefined();
  expect(batch.attributes).toEqual({
    "pong.channel": "letter",
    "pong.batch.id": anyId,
    "pong.batch.size": 2,
  });
  expect(isInside(find("POST"), batch)).toBe(true);
  expect(letters).toHaveLength(2);

  for (const name of ["POST /bob", "POST /ann"]) {
    const [letter, ...others] = letters.filter((one) =>
      isInside(one, find(name)),
    );

    expect(others).toEqual([]);
    expect(letter?.links.map(({ context }) => context)).toEqual([
      batch.spanContext(),
    ]);
    expect(letter?.attributes["pong.reply"]).toBe("submitted");
  }
});

test("the provider says no, or nothing: the span is an error, and says nothing that could name somebody", async () => {
  const { read } = start();

  const { notify, worker } = startApp((count) => {
    if (count === 1) {
      return { status: "rejected", reason: "refused" };
    }

    return new Error("the address of bob is broken");
  });

  await notify.shop.paid({ to: bob, order: "o1" }, none);
  await notify.shop.paid({ to: bob, order: "o2" }, none);
  await worker.run();

  const spans = read().filter(({ name }) => name.startsWith("pong"));

  expect(
    spans.map(({ status, events, attributes }) => ({
      status,
      events,
      type: attributes["error.type"],
      reply: attributes["pong.reply"],
    })),
  ).toEqual([
    { status: { code: 2 }, events: [], type: "rejected", reply: "rejected" },
    { status: { code: 2 }, events: [], type: "unknown", reply: "unknown" },
  ]);

  const everything = JSON.stringify(
    read().map(({ name, attributes, resource }) => ({
      name,
      attributes,
      resource: resource.attributes,
    })),
  );

  expect(everything).not.toMatch(/bob|address of|secret/);
});

test("the provider is busy: that is no error", async () => {
  const { find } = start();
  const { notify, worker } = startApp(() => ({ status: "busy" }));

  await notify.shop.paid({ to: bob, order: "o1" }, none);
  await worker.run();

  const { status, attributes } = find("pong post shop.paid");

  expect(status).toEqual({ code: 0 });
  expect(attributes["pong.reply"]).toBe("busy");
});

test("nobody samples the request: its delivery is not sampled either", async () => {
  const { request, read } = start({
    sampler: new ParentBasedSampler({ root: new TraceIdRatioBasedSampler(0) }),
  });

  const { notify, worker } = startApp();

  await request("POST /pay", () =>
    notify.shop.paid({ to: bob, order: "o1" }, none),
  );
  await worker.run();

  expect(read()).toEqual([]);
});

test("no SDK is registered: everything goes out as always", async () => {
  const { notify, worker } = startApp();

  await notify.shop.paid({ to: bob, order: "o1" }, none);
  await notify.shop.letter({ to: [bob, ann], order: "o1" }, none);
  await worker.run();

  const [paid] = await notify.shop.paid.explain({ to: bob, order: "o1" });
  const [letter] = await notify.shop.letter.explain({ to: ann, order: "o1" });

  expect(paid?.channels.post.at(-1)?.outcome.status).toBe("submitted");
  expect(letter?.channels.letter.at(-1)?.outcome.status).toBe("submitted");
});
