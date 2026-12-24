/** The made-up computer's HTTP routes: the reads, and a refusal for the rest. */
import { Effect } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";

import type { Computer } from "./computer";
import { readOnly } from "./words";

const releasesPage = "https://github.com/timmo001/system-bridge/releases";

const read = ({ data }: Computer, path: string) => {
  switch (path) {
    case "/api/releases":
      return Response.json({
        version: data.modules.system.version,
        releases: data.releases,
        more: releasesPage,
      });
    case "/api/keys":
      return Response.json({ clients: data.keyedClients });
    case "/api/push/subscriptions":
      return Response.json(data.pushSubscribers);
    default:
      return Response.json({ error: "Not in the demo" }, { status: 404 });
  }
};

export const fakeHttp = (computer: Computer) =>
  HttpClient.make((request, url) =>
    Effect.sync(() =>
      HttpClientResponse.fromWeb(
        request,
        request.method === "GET"
          ? read(computer, url.pathname)
          : Response.json({ error: readOnly }, { status: 403 }),
      ),
    ),
  );
