/** What a database can keep, exactly as it is. */
export type Json =
  string | number | boolean | null | Json[] | { [key: string]: Json };
