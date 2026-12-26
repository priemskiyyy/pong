const STEP = 8192;

/** In small steps, because a function takes only so many arguments. */
export const toBase64 = (bytes: Uint8Array) => {
  let text = "";

  for (let start = 0; start < bytes.length; start += STEP) {
    text += String.fromCharCode(...bytes.subarray(start, start + STEP));
  }

  return btoa(text);
};
