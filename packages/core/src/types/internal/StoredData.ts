import type { OpenFields } from "src/types/internal/OpenFields";
import type { SentData } from "src/types/internal/SentData";

/** The data as it was sent, to find a message again. A secret cannot be searched. */
export type StoredData<Data> = SentData<OpenFields<Data>>;
