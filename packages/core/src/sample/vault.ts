const reverse = (text: string) => text.split("").reverse().join("");

/** Not a real one. A real one asks a key management service. */
export const vault = {
  seal: async (plain: string) => reverse(btoa(encodeURIComponent(plain))),
  open: async (sealed: string) => decodeURIComponent(atob(reverse(sealed))),
};
