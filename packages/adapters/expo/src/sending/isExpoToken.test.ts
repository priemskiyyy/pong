import { Expo } from "expo-server-sdk";
import { isExpoToken } from "src/sending/isExpoToken";
import { expect, test } from "vitest";

test.each([
  "ExponentPushToken[abc]",
  "ExpoPushToken[abc]",
  "ExpoPushToken[]",
  "ExpoPushToken[a\nb]",
  "ExponentPushToken[abc",
  "exponentpushtoken[abc]",
  " ExponentPushToken[abc]",
  "ExponentPushToken[abc] ",
  "ExponentPushToken[abc]\n",
  "00000000-aAbB-1111-2222-333333333333",
  "00000000-aAbB-1111-2222-333333333333\n",
  "00000000-0000-0000-0000-00000000000",
  "fcm:APA91b",
  "",
])("%j: the SDK says the same", (token) => {
  expect(isExpoToken(token)).toBe(Expo.isExpoPushToken(token));
});
