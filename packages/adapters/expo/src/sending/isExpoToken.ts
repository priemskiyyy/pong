const WRAPPED = /^Expo(?:nent)?PushToken\[.*\]$/s;
const BARE = /^[a-z\d]{8}-[a-z\d]{4}-[a-z\d]{4}-[a-z\d]{4}-[a-z\d]{12}$/i;

/** The same answer as `Expo.isExpoPushToken()` of the SDK, which an adapter never imports. A test compares the two. */
export const isExpoToken = (token: string) =>
  WRAPPED.test(token) || BARE.test(token);
