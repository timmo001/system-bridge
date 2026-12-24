import type { KeyedClient, PushSubscriber } from "~/lib/devices";

import { iso, DAY, HOUR, MINUTE, type Plain } from "./offsets";

const keyed = (id: string, name: string, created: number) =>
  ({ id, name, kind: "client", created: iso(-created) }) as const;

export const keyedClients: readonly Plain<KeyedClient>[] = [
  {
    ...keyed("example-phone", "Example Phone", 30 * DAY),
    lastUsed: iso(-2 * HOUR),
  },
  {
    ...keyed("example-tablet", "Example Tablet", 18 * DAY),
    lastUsed: iso(-3 * DAY),
  },
  {
    ...keyed("home-assistant", "Home Assistant", 90 * DAY),
    lastUsed: iso(-MINUTE),
  },
  // Made but never used
  keyed("scripts", "Shell scripts", 6 * DAY),
];

export const pushSubscribers: readonly Plain<PushSubscriber>[] = [
  {
    client: {
      id: "example-phone",
      name: "Example Phone",
      platform: "android",
    },
    kinds: ["notifications", "updates", "activity"],
    created: iso(-30 * DAY),
    endpointHost: "push.example.test",
  },
  {
    client: { id: "example-tablet", name: "Example Tablet", platform: "web" },
    kinds: ["notifications"],
    created: iso(-18 * DAY),
    endpointHost: "browser-push.example.test",
  },
];
