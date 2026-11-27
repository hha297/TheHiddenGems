/** ISO-8601 timestamp string from the database / API. */
export type ISODateString = string;

/** UUID string. */
export type UUID = string;

export type Paginated<T> = {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
};

export type Result<T, E = string> =
  | { ok: true; data: T }
  | { ok: false; error: E };
