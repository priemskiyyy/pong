/** Calls when somebody comes back to the page, or the line is back. React Native has no document, and an app there calls `refresh` itself. */
export const watchReturn = (handleReturn: () => void) => {
  if (typeof document === "undefined") {
    return () => {};
  }

  const handleVisibility = () => {
    if (document.visibilityState !== "hidden") {
      handleReturn();
    }
  };

  document.addEventListener("visibilitychange", handleVisibility);
  globalThis.addEventListener("online", handleReturn);

  return () => {
    document.removeEventListener("visibilitychange", handleVisibility);
    globalThis.removeEventListener("online", handleReturn);
  };
};
