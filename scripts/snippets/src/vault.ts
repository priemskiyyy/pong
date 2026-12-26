/** Seals nothing. It is only here so that the examples run. */
export const vault = {
  seal: async (plain: string) => `sealed ${plain}`,
  open: async (sealed: string) => sealed.slice("sealed ".length),
};
