import type { Answer } from "@priemskiyyy/pong";

/** The channel is not there any more, or nobody reads it. */
const GONE = new Set(["channel_not_found", "is_archived"]);

/** Something about the token, the app or the workspace. It is not the fault of this message, so it waits instead of being lost. */
const ACCOUNT = new Set([
  "access_denied",
  "accesslimited",
  "account_inactive",
  "deprecated_endpoint",
  "ekm_access_denied",
  "enterprise_is_restricted",
  "invalid_auth",
  "messages_tab_disabled",
  "method_deprecated",
  "missing_scope",
  "no_permission",
  "not_allowed_token_type",
  "not_authed",
  "org_login_required",
  "team_access_not_granted",
  "team_added_to_org",
  "team_not_found",
  "token_expired",
  "token_revoked",
  "two_factor_setup_required",
]);

/** Slack took nothing: too many messages, or it was away. */
const LATER = new Set([
  "message_limit_exceeded",
  "rate_limited",
  "ratelimited",
  "request_timeout",
  "service_unavailable",
]);

/** Slack broke in the middle, and the message may be there. */
const UNKNOWN = new Set(["fatal_error", "internal_error"]);

/** If the answer is no JSON, the SDK puts all of it in the place of the word. */
const WORD = /^[a-z][a-z0-9_]*$/;

/** What a word of Slack says about a message, or an error if nobody knows whether it was posted. */
export const judgeAnswer = (
  word: string,
): Extract<Answer, { status: "busy" | "rejected" }> | Error => {
  if (!WORD.test(word)) {
    return new Error("Slack: an answer that makes no sense");
  }

  if (UNKNOWN.has(word)) {
    return new Error(`Slack: ${word}`);
  }

  if (LATER.has(word)) {
    return { status: "busy" };
  }

  if (ACCOUNT.has(word)) {
    return { status: "busy", because: new Error(`Slack: ${word}`) };
  }

  if (GONE.has(word)) {
    return { status: "rejected", reason: "address-gone" };
  }

  return { status: "rejected", reason: "refused" };
};
