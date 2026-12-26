export type Vault = {
  seal: (plain: string) => Promise<string>;
  open: (sealed: string) => Promise<string>;
};
