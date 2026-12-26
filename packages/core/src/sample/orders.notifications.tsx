import { link } from "src/index";
import { db } from "src/sample/db";
import { Receipt } from "src/sample/emails/Receipt";
import { app, notification, order } from "src/sample/pong";
import { match } from "ts-pattern";
import { z } from "zod";

const Change = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("shipped"),
    carrier: z.object({ name: z.string() }),
  }),
  z.object({ type: z.literal("delivered") }),
  z.object({ type: z.literal("refunded"), amount: z.number() }),
]);

export const changed = notification({
  kind: "activity",
  to: "user",
  data: { order, change: Change },
  access: "everyone",
  channels: { push: "now", inbox: "now" },
  content: ({ order, change }) => ({
    title: order.name,
    text: match(change)
      .with(
        { type: "shipped" },
        ({ carrier }) => `On its way with ${carrier.name}`,
      )
      .with({ type: "delivered" }, () => "Delivered")
      .with({ type: "refunded" }, ({ amount }) => `Refunded: ${amount} €`)
      .exhaustive(),
    opens: app.order(order),
  }),
});

export const receipt = notification({
  kind: "activity",
  to: "user",
  data: { order },
  access: "everyone",
  channels: {
    email: {
      content: async ({ to, order }) => ({
        subject: `Your receipt for ${order.name}`,
        body: <Receipt customer={to} order={order} />,
        attachments: [
          { name: "receipt.pdf", content: await db.invoice.pdf(order) },
        ],
      }),
    },
  },
  content: ({ order }) => ({
    title: "Your receipt",
    text: order.name,
    opens: app.order(order),
  }),
});

export const paymentFailed = notification({
  kind: "activity",
  to: "team",
  data: { payment: z.object({ id: z.string() }), order },
  access: "everyone",
  channels: { slack: "now" },
  content: ({ order }) => ({
    title: "Payment failed",
    text: order.name,
    opens: link(`https://admin.acme.com/orders/${order.id}`),
  }),
});
