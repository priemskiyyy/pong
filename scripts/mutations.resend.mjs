const resend = "packages/adapters/resend/src";
const contract = "adapters/resend/src/conformance";
const sending = "adapters/resend/src/sending/sending";
const errors = "adapters/resend/src/sending/readError";
const rendering = "adapters/resend/src/rendering/rendering";
const sender = "adapters/resend/src/sending/wrongSender";
const nothing = "adapters/resend/src/nothingLeft";
const webhook = "adapters/resend/src/receiving/webhook";

/** What somebody can get wrong between Pong and Resend. `noticed` lists the tests that have to see it. */
export const mutations = [
  {
    bug: "Resend: an email goes out without its key",
    file: `${resend}/sending/sendAlone.ts`,
    before: "    idempotencyKey: message.key,\n",
    after: "",
    noticed: [contract, sending],
  },
  {
    bug: "Resend: a batch goes out without its key",
    file: `${resend}/sending/sendTogether.ts`,
    before: "    idempotencyKey: key,\n",
    after: "",
    noticed: [contract, sending],
  },
  {
    bug: "Resend: one that is refused stops the whole batch",
    file: `${resend}/sending/sendTogether.ts`,
    before: '    batchValidation: "permissive",\n',
    after: "",
    noticed: [sending],
  },
  {
    bug: "Resend: nobody counts the answers of a batch",
    file: `${resend}/sending/sendTogether.ts`,
    before: "ids.length + refused.size !== messages.length",
    after: "messages.length < 0",
    noticed: [sending],
  },
  {
    bug: "Resend: the answers of a batch move up by one after a refusal",
    file: `${resend}/sending/sendTogether.ts`,
    before: "refused.has(index) ? undefined : ids.shift()",
    after: "ids.shift()",
    noticed: [contract, sending],
  },
  {
    bug: "Resend: an attachment travels in a batch",
    file: `${resend}/resend.ts`,
    before: "content.attachments.length === 0",
    after: "content.attachments.length >= 0",
    noticed: [sending],
  },
  {
    bug: "Resend: a batch that is refused as a whole goes out one by one, and later again",
    file: `${resend}/resend.ts`,
    before: "return sendTogether(made, batch);",
    after:
      'const all = await sendTogether(made, batch); return all.every((one) => "status" in one && one.status === "rejected") ? Promise.all(batch.messages.map((message) => sendAlone(made, message, batch.signal))) : all;',
    noticed: [sending],
  },
  {
    bug: "Resend: a request that nobody can judge counts as refused",
    file: `${resend}/sending/readError.ts`,
    before: "if (isUnknown(error)) {",
    after: "if (error.name === 7) {",
    noticed: [contract, errors],
  },
  {
    bug: "Resend: 409 counts as refused, although the first one may be out",
    file: `${resend}/sending/readError.ts`,
    before: "  statusCode === 408 ||\n  statusCode === 409;",
    after: "  statusCode === 408;",
    noticed: [errors],
  },
  {
    bug: "Resend: a wrong key loses the email",
    file: `${resend}/sending/readError.ts`,
    before: "if (isAboutAccount(error)) {",
    after:
      "if (error.statusCode === 429 || error.message?.startsWith(NO_KEY)) {",
    noticed: [errors],
  },
  {
    bug: "Resend: a domain that is not verified loses the email",
    file: `${resend}/sending/readError.ts`,
    before: "    return waitForSender();",
    after: '    return { status: "rejected", reason: "refused" };',
    noticed: [errors, sender],
  },
  {
    bug: "Resend: a domain that is not verified loses a whole batch",
    file: `${resend}/sending/sendTogether.ts`,
    before: "if (isAboutSender(refused.get(index))) {",
    after: "if (refused.get(index) === 7) {",
    noticed: [sender],
  },
  {
    bug: "Resend: an address that is none waits for a better sender",
    file: `${resend}/sending/isAboutSender.ts`,
    before: "message !== undefined && WORDS.test(message)",
    after: "message !== undefined",
    noticed: [sender],
  },
  {
    bug: "Resend: nobody reads how long to wait",
    file: `${resend}/sending/readError.ts`,
    before:
      'if (isTooFast(error)) {\n    return { status: "busy", after: readAfter(headers) };',
    after: 'if (isTooFast(error)) {\n    return { status: "busy" };',
    noticed: [errors],
  },
  {
    bug: "Resend: the address of a person ends up in a log",
    file: `${resend}/sending/readError.ts`,
    before: "`Resend: ${name}, status ${statusCode}`",
    after: "`Resend: ${name}, status ${statusCode}, ${message}`",
    noticed: [errors],
  },
  {
    bug: "Resend: the button to unsubscribe is missing",
    file: `${resend}/sending/toHeaders.ts`,
    before: "unsubscribe !== null &&",
    after: "unsubscribe === undefined &&",
    noticed: [sending],
  },
  {
    bug: "Resend: a tag that Resend refuses",
    file: `${resend}/sending/toTags.ts`,
    before: 'name.replaceAll(/[^\\w-]/g, "_")',
    after: "name",
    noticed: [contract, sending],
  },
  {
    bug: "Resend: the sender is not written down with the email",
    file: `${resend}/rendering/renderEmail.ts`,
    before: "    from: from ?? sender,\n",
    after: '    from: from ?? "",\n',
    noticed: [rendering],
  },
  {
    bug: "Resend: a field that a helper of the app returns by mistake goes on, such as a bcc",
    file: `${resend}/rendering/renderEmail.ts`,
    before:
      '  { subject, body, from, replyTo, cc, attachments = [] }: EmailContent,\n  { from: sender, react }: Pick<ResendOptions, "from" | "react">,\n): Promise<PlainEmail> => {\n  const html = await react.render(body);\n\n  return {\n',
    after:
      '  { subject, body, from, replyTo, cc, attachments = [], ...more }: EmailContent,\n  { from: sender, react }: Pick<ResendOptions, "from" | "react">,\n): Promise<PlainEmail> => {\n  const html = await react.render(body);\n\n  return {\n    ...more,\n',
    noticed: [rendering],
  },
  {
    bug: "Resend: somebody else says that an email arrived",
    file: `${resend}/receiving/verifyRequest.ts`,
    before: "      return null;",
    after: "      return JSON.parse(payload);",
    noticed: [webhook],
  },
  {
    bug: "Resend: a wrong secret looks like a wrong signature",
    file: `${resend}/receiving/verifyRequest.ts`,
    before:
      'error instanceof Error && error.name === "WebhookVerificationError"',
    after: "error instanceof Error",
    noticed: [webhook],
  },
  {
    bug: "Resend: a full mailbox is a dead address",
    file: `${resend}/receiving/toConfirmation.ts`,
    before: 'type === "Permanent" &&',
    after: "type !== undefined &&",
    noticed: [webhook],
  },
  {
    bug: "Resend: words that were refused are a dead address",
    file: `${resend}/receiving/toConfirmation.ts`,
    before: ' && subType !== "MessageRejected"',
    after: "",
    noticed: [webhook],
  },
  {
    bug: "Resend: a webhook that was too early never comes again",
    file: `${resend}/resendWebhook.ts`,
    before: 'status === "unknown-message" &&',
    after: 'status === "recorded" &&',
    noticed: [webhook],
  },
  {
    bug: "Resend: a webhook about the email of somebody else comes for ever",
    file: `${resend}/receiving/isStillComing.ts`,
    before: "data.tags?.[TAG] !== undefined &&",
    after: "data.tags?.[TAG] !== TAG &&",
    noticed: [webhook],
  },
  {
    bug: "Resend: a webhook about a forgotten email comes for ever",
    file: `${resend}/receiving/isStillComing.ts`,
    before: "now - Date.parse(data.created_at) < HOUR",
    after: "now - Date.parse(data.created_at) < Infinity",
    noticed: [webhook],
  },
  {
    bug: "Resend: without a client, emails that never left are frozen, and somebody who cancelled gets one",
    file: `${resend}/makeClient.ts`,
    before: "return null;",
    after: 'throw new Error("There is no client");',
    noticed: [nothing, webhook],
  },
  {
    bug: "Resend: the key ends up in a log",
    file: `${resend}/makeClient.ts`,
    before: "  try {\n    return client();\n  } catch {\n    return null;\n  }",
    after: "  return client();",
    noticed: [nothing, webhook],
  },
  {
    bug: "Resend: the key could not be fetched, and that counts as maybe sent",
    file: `${resend}/sending/readError.ts`,
    before: "  message?.startsWith(NO_KEY) === true;",
    after: "  false;",
    noticed: [nothing],
  },
  {
    bug: "Resend: a quota that is used up makes no noise",
    file: `${resend}/sending/readError.ts`,
    before: ' && name?.endsWith("_quota_exceeded") !== true',
    after: "",
    noticed: [errors],
  },
  {
    bug: "Resend: the reason why there is no key ends up in a log",
    file: `${resend}/sending/readError.ts`,
    before: "if (message?.startsWith(NO_KEY) === true) {",
    after: "if (message === null) {",
    noticed: [nothing],
  },
  {
    bug: "Resend: an error without a status counts as refused",
    file: `${resend}/sending/readError.ts`,
    before: "  statusCode === undefined ||\n",
    after: "",
    noticed: [sending],
  },
  {
    bug: "Resend: a title with a line break loses the email",
    file: `${resend}/sending/toEmail.ts`,
    before: "subject: toLine(subject)",
    after: "subject",
    noticed: [sending],
  },
];
