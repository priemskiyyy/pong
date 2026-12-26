/** A plugin made a delivery wait. */
export type Hold = {
  delivery: string;
  by: string;
  since: Date;
  until: Date;
};
