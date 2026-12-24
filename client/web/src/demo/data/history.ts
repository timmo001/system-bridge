import { HOUR, MINUTE } from "./offsets";

/** How far back the readings go when the page opens, and how far apart. */
export const history = { span: 24 * HOUR, every: MINUTE };
