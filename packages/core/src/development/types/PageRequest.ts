/** What a browser or an agent asks, once it is clear that they are on this computer. */
export type PageRequest = {
  method: string;
  path: string;
  search: URLSearchParams;
  /** The fields of a form. */
  fields: URLSearchParams;
};
