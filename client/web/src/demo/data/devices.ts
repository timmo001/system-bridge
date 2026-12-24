import type { KeyedClient, PushSubscriber } from "~/lib/devices";

import { iso, DAY, HOUR, type Plain } from "./offsets";

export const keyedClients: readonly Plain<KeyedClient>[] = [
  {
    id: "example-phone",
    name: "Example Phone",
    kind: "client",
    created: iso(-30 * DAY),
    lastUsed: iso(-2 * HOUR),
  },
];

export const pushSubscribers: readonly Plain<PushSubscriber>[] = [
  {
    client: {
      id: "example-phone",
      name: "Example Phone",
      platform: "android",
    },
    kinds: ["notifications", "updates"],
    created: iso(-30 * DAY),
    endpointHost: "push.example.test",
  },
];
