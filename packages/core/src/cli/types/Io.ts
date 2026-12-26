/** The computer that a command runs on, so that a test can stand in for it. Every file is named from the folder where the command runs. */
export type Io = {
  out: (text: string) => Promise<void>;
  err: (text: string) => Promise<void>;
  exists: (file: string) => boolean;
  /** `null` if there is no such file. */
  read: (file: string) => Promise<string | null>;
  write: (file: string, text: string) => Promise<void>;
  /** What a file of the app exports. */
  load: (file: string) => Promise<object>;
};
