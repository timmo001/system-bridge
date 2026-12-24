/** A time in the made-up data, as an offset from when the page opened. */
export class Offset {
  constructor(
    readonly millis: number,
    readonly unit: "seconds" | "millis" | "iso",
  ) {}

  /** The time itself, for a page opened at `openedAt`. */
  at(openedAt: number) {
    const time = openedAt + this.millis;

    switch (this.unit) {
      case "seconds":
        return Math.round(time / 1000);
      case "millis":
        return time;
      case "iso":
        return new Date(time).toISOString();
    }
  }
}

/** A time in Unix seconds, `millis` from when the page opened. */
export const seconds = (millis: number) => new Offset(millis, "seconds");

/** A time in Unix milliseconds, `millis` from when the page opened. */
export const milliseconds = (millis: number) => new Offset(millis, "millis");

/** A time as ISO 8601 text, `millis` from when the page opened. */
export const iso = (millis: number) => new Offset(millis, "iso");

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export const KiB = 1024;
export const MiB = 1024 * KiB;
export const GiB = 1024 * MiB;

/** `T`, with any of its numbers and strings allowed to be a time. */
export type Plain<T> = T extends number | string
  ? T | Offset
  : T extends readonly (infer Item)[]
    ? readonly Plain<Item>[]
    : T extends object
      ? { readonly [Key in keyof T]: Plain<T[Key]> }
      : T;
