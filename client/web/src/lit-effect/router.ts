/**
 * A typed router: routes declare their path params and search as Schemas,
 * and the current route is an atom.
 *
 * @module
 */
import { Option, Schema } from "effect";
import { Atom } from "effect/reactivity";

/** What a route's search params encode to: optional strings by name. */
export type SearchEncoded = { readonly [key: string]: string | undefined };

/** What a route's path params encode to: one string per `:name` segment. */
export type ParamsEncoded = { readonly [key: string]: string };

export interface RouteDefinition<P, S> {
  /** The path, with `:name` segments for params, such as `/issues/:id`. */
  readonly path: string;
  readonly params: Schema.Codec<P, ParamsEncoded>;
  /** Every key must be optional, so a URL without them still matches. */
  readonly search: Schema.Codec<S, SearchEncoded>;
}

export const NoParams = Schema.Struct({});

export const NoSearch = Schema.Struct({});

export const route = <P, S>(
  path: string,
  params: Schema.Codec<P, ParamsEncoded>,
  search: Schema.Codec<S, SearchEncoded>,
): RouteDefinition<P, S> => ({ path, params, search });

// oxlint-disable-next-line typescript/no-explicit-any -- each route keeps its own param and search types
type AnyRoutes = { readonly [name: string]: RouteDefinition<any, any> };

export type ParamsOf<R extends AnyRoutes, K extends keyof R> =
  R[K] extends RouteDefinition<infer P, infer _> ? P : never;

export type SearchOf<R extends AnyRoutes, K extends keyof R> =
  R[K] extends RouteDefinition<infer _, infer S> ? S : never;

/** A route the URL points at, with its decoded params and search. */
export interface LocationOf<R extends AnyRoutes, K extends keyof R> {
  readonly name: K;
  readonly params: ParamsOf<R, K>;
  readonly search: SearchOf<R, K>;
}

/** The page the URL points at, or `notFound`. */
export type Location<R extends AnyRoutes> =
  | { readonly [K in keyof R]: LocationOf<R, K> }[keyof R]
  | { readonly name: "notFound"; readonly path: string };

export interface HrefOptions<P, S> {
  readonly params?: P;
  readonly search?: S;
  readonly hash?: string;
}

export interface RouterOptions {
  /**
   * Where the app lives, such as Vite's `import.meta.env.BASE_URL`. Not used
   * with `hash`: the page's own address is the base.
   */
  readonly basePath?: string;
  /**
   * Keeps the app's page in the URL's #, such as `#/settings`, for a static
   * site with no file for other paths. The page's own path and query never
   * change. A page with a `<base>` isn't supported, as it points # links at
   * another page.
   */
  readonly hash?: boolean;
  /** The sessionStorage key scroll positions are kept under. */
  readonly scrollKey?: string;
  /**
   * A new address for an old one, so old links and bookmarks still land. It's
   * given the app's address, with or without `hash`, and returns what `href`
   * gives, that address changed or, with `hash`, a path such as `/settings`.
   */
  readonly redirect?: (url: URL) => string | undefined;
  /**
   * Asked before moving to another page, by a link, `navigate`, back or
   * forward; `false` stays. Such as groundwork-ui's `confirmLeave`, which
   * asks while a form has unsaved changes.
   */
  readonly beforeLeave?: () => boolean | Promise<boolean>;
}

const segments = (path: string) =>
  path.split("/").filter((part) => part !== "");

const matchParams = (pattern: readonly string[], path: readonly string[]) => {
  if (pattern.length !== path.length) return undefined;

  const params = new Map<string, string>();

  for (const [index, part] of pattern.entries()) {
    const actual = path[index] ?? "";

    if (part.startsWith(":")) {
      // A stray `%` doesn't decode, so the address matches nothing
      try {
        params.set(part.slice(1), decodeURIComponent(actual));
      } catch {
        return undefined;
      }
    } else if (part !== actual) {
      return undefined;
    }
  }

  return Object.fromEntries(params);
};

/**
 * Decodes search params, dropping the ones that don't decode, so a bad value
 * in a shared link falls back to its default rather than a missing page.
 */
const decodeSearch = <S>(
  schema: Schema.Codec<S, SearchEncoded>,
  params: URLSearchParams,
): S => {
  const decode = Schema.decodeUnknownOption(schema);
  const entries = Object.fromEntries(params);

  return Option.getOrElse(decode(entries), () => {
    const kept = new Map<string, string>();

    for (const [key, value] of Object.entries(entries)) {
      if (
        Option.isSome(decode({ ...Object.fromEntries(kept), [key]: value }))
      ) {
        kept.set(key, value);
      }
    }

    return Schema.decodeUnknownSync(schema)(Object.fromEntries(kept));
  });
};

/**
 * A router over typed routes: their params and search are Schema codecs, so
 * links are built from typed values and URLs decode back to them. The
 * current location is an atom, links within the app navigate without a
 * reload, and scroll positions are restored on back and forward.
 */
export const makeRouter = <const R extends AnyRoutes>(
  routes: R,
  options: RouterOptions = {},
) => {
  const basePath = options.hash
    ? ""
    : (options.basePath ?? "").replace(/\/$/, "");

  const scrollKey = options.scrollKey ?? "gw-scroll";
  const navigationEvent = "gw-navigate";

  const compiled = Object.entries(routes).map(([name, definition]) => ({
    name,
    definition,
    pattern: segments(definition.path),
  }));

  /** Whether a path is the app's: the base path itself or under it, not `/apples` beside `/app`. */
  const inApp = (pathname: string) =>
    basePath === "" ||
    pathname === basePath ||
    pathname.startsWith(`${basePath}/`);

  // Everything below works on the app's address: a URL whose path, search and
  // hash are the app's page, search params and section. Only these two know
  // that with `hash` it's kept in the browser address's #.

  /** The app's address at a browser address. */
  const toApp = (url: URL): URL => {
    if (!options.hash) return url;

    const fragment = url.hash.slice(1);

    // Joined as text: resolved as a URL, a `//name` would be read as a host
    return new URL(
      `${url.protocol}//${url.host}${fragment.startsWith("/") ? fragment : `/${url.hash}`}`,
    );
  };

  /** The browser address an app address is kept at, on the page showing. */
  const toBrowser = (app: URL): URL => {
    if (!options.hash) return app;

    const url = new URL(location.href);

    url.hash = `${app.pathname}${app.search}${app.hash}`;

    return url;
  };

  /** The app's address now. */
  const showing = () => toApp(new URL(location.href));

  /** Whether an address has the real path and query of the page showing. */
  const isThisPage = (url: {
    readonly pathname: string;
    readonly search: string;
  }) => url.pathname === location.pathname && url.search === location.search;

  /** The section the address names, with no `#`, or `""`, still encoded. */
  const section = () => showing().hash.slice(1);

  /** The location a URL points at, or `notFound` outside the base path. */
  const parse = (url: URL): Location<R> => {
    const app = toApp(url);

    if (!inApp(app.pathname)) return { name: "notFound", path: app.pathname };

    const path = app.pathname.slice(basePath.length);
    const parts = segments(path);

    for (const { name, definition, pattern } of compiled) {
      const raw = matchParams(pattern, parts);

      if (raw === undefined) continue;

      const params = Schema.decodeUnknownOption(definition.params)(raw);

      if (Option.isNone(params)) continue;

      return {
        name,
        params: params.value,
        search: decodeSearch(definition.search, app.searchParams),
      } as Location<R>;
    }

    return { name: "notFound", path };
  };

  /**
   * A link to a route, with its params and search encoded. A param that is
   * `.` or `..` can't round-trip, since the browser resolves it as a step in
   * the path, even as `%2E`.
   */
  const href = <K extends keyof R & string>(
    name: K,
    { params, search, hash }: HrefOptions<ParamsOf<R, K>, SearchOf<R, K>> = {},
  ): string => {
    const definition = routes[name];

    if (definition === undefined) return options.hash ? "#/" : basePath || "/";

    const encodedParams =
      params === undefined ? {} : Schema.encodeSync(definition.params)(params);

    const path = segments(definition.path)
      .map((part) =>
        part.startsWith(":")
          ? encodeURIComponent(encodedParams[part.slice(1)] ?? "")
          : part,
      )
      .join("/");

    const query = new URLSearchParams();

    if (search !== undefined) {
      for (const [key, value] of Object.entries(
        Schema.encodeSync(definition.search)(search),
      )) {
        if (value !== undefined && value !== "") query.set(key, value);
      }
    }

    return `${options.hash ? "#" : basePath}/${path}${query.size > 0 ? `?${query.toString()}` : ""}${hash ? `#${hash}` : ""}`;
  };

  const positions = Schema.decodeUnknownOption(
    Schema.fromJsonString(Schema.Record(Schema.String, Schema.Finite)),
  );

  const scrollPositions = (): { readonly [url: string]: number } => {
    try {
      return Option.getOrElse(
        positions(sessionStorage.getItem(scrollKey)),
        () => ({}),
      );
    } catch {
      return {};
    }
  };

  const rememberScroll = () => {
    try {
      sessionStorage.setItem(
        scrollKey,
        JSON.stringify({
          ...scrollPositions(),
          [location.href]: window.scrollY,
        }),
      );
    } catch {
      // Storage can be unavailable, such as in a private window
    }
  };

  let cancelRestore: (() => void) | undefined;

  /**
   * Runs `attempt` each time the page grows until it reports it's done, for
   * up to five seconds. Someone scrolling or typing stops it.
   */
  const scrollWhenReady = (attempt: () => boolean) => {
    cancelRestore?.();

    const run = () => {
      if (attempt()) stop();
    };

    const observer = new ResizeObserver(run);
    const timer = setTimeout(() => stop(), 5000);

    // A held Enter repeating is the press that asked, not a new one
    const interrupt = (event: Event) => {
      if ("repeat" in event && event.repeat && "key" in event) {
        if (event.key === "Enter") return;
      }

      stop();
    };

    const stop = () => {
      observer.disconnect();
      clearTimeout(timer);

      for (const type of ["wheel", "touchstart", "keydown"]) {
        window.removeEventListener(type, interrupt, { capture: true });
      }

      cancelRestore = undefined;
    };

    // Capture listeners, so the event under way, such as the Enter that
    // navigated, has already passed them
    for (const type of ["wheel", "touchstart", "keydown"]) {
      window.addEventListener(type, interrupt, {
        capture: true,
        passive: true,
      });
    }

    cancelRestore = stop;

    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (cancelRestore !== stop) return;

        observer.observe(document.body);
        run();
      }),
    );
  };

  const restoreScroll = () => {
    const target = scrollPositions()[location.href] ?? 0;

    if (target <= 0) {
      cancelRestore?.();
      window.scrollTo(0, 0);

      return;
    }

    scrollWhenReady(() => {
      if (document.documentElement.scrollHeight - window.innerHeight < target) {
        return false;
      }

      window.scrollTo(0, target);

      return true;
    });
  };

  /** The address of the page showing, which a held back or forward returns to; set once the location is first read. */
  let shown = "";

  /** Counts the moves to another page, as only the latest may go ahead. */
  let moves = 0;

  /** Asks `beforeLeave`. A yes that comes after a newer move is a no. */
  const ask = (): boolean | Promise<boolean> => {
    const move = ++moves;
    const allowed = options.beforeLeave?.() ?? true;

    if (allowed === true || allowed === false) return allowed;

    return allowed.then((leave) => leave && move === moves);
  };

  /** Runs `go` once `beforeLeave` agrees, at once when nothing asks. */
  const leaving = (go: () => void) => {
    const allowed = ask();

    if (allowed === true) go();
    else if (allowed !== false) {
      void allowed.then((leave) => {
        if (leave) go();
      });
    }
  };

  const go = (next: URL, navigation: { readonly replace?: boolean }) => {
    const samePath = next.pathname === showing().pathname;

    rememberScroll();

    if (navigation.replace) {
      history.replaceState(null, "", toBrowser(next).href);
    } else {
      history.pushState(null, "", toBrowser(next).href);
    }

    if (!samePath) window.scrollTo(0, 0);

    window.dispatchEvent(new Event(navigationEvent));
  };

  /**
   * The app address a link or `navigate` goes to. With `hash`, a bare
   * `#section` is a section of the page showing.
   */
  const destination = (url: URL): URL => {
    const bare =
      options.hash &&
      url.hash !== "" &&
      !url.hash.startsWith("#/") &&
      isThisPage(url);

    if (!bare) return toApp(url);

    const app = showing();

    app.hash = url.hash;

    return app;
  };

  /**
   * Goes to a URL within the app without reloading. A new path scrolls to
   * the top; changing only the search keeps the scroll position. Moving to
   * another page asks `beforeLeave` first.
   */
  const navigate = (
    url: string,
    navigation: { readonly replace?: boolean } = {},
  ) => {
    const next = destination(new URL(url, location.href));
    const current = showing();

    if (next.href === current.href) return;

    if (next.pathname === current.pathname) go(next, navigation);
    else leaving(() => go(next, navigation));
  };

  /** Scrolls a section to the top of the page once the page is tall enough. */
  const scrollToSection = (section: Element) => {
    scrollWhenReady(() => {
      section.scrollIntoView({ block: "start" });

      const margin = Number.parseFloat(
        getComputedStyle(section).scrollMarginTop,
      );

      return Math.abs(section.getBoundingClientRect().top - (margin || 0)) < 2;
    });
  };

  /** The browser address for what `redirect` returned. */
  const redirected = (target: string): string => {
    if (!options.hash) return target;

    // A full address is the app's, as `redirect` was given, or the page's own
    const path =
      target.startsWith(`${location.origin}/`) && !isThisPage(new URL(target))
        ? target.slice(location.origin.length)
        : target;

    return path.startsWith("/") ? `#${path}` : path;
  };

  const read = (): Location<R> => {
    const target = options.redirect?.(showing());

    if (target !== undefined) {
      history.replaceState(null, "", redirected(target));
    }

    shown = location.href;

    return parse(new URL(location.href));
  };

  /** The link within the app a click lands on, if any. */
  const appLink = (event: MouseEvent) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return undefined;
    }

    const link = event
      .composedPath()
      .find((target) => target instanceof HTMLAnchorElement);

    if (
      link?.target !== "" ||
      link.hasAttribute("download") ||
      link.origin !== location.origin ||
      !(options.hash ? isThisPage(link) : inApp(link.pathname))
    ) {
      return undefined;
    }

    return link;
  };

  /** The page to show, from the URL, following links, back and forward. */
  const currentLocation = Atom.readable((get) => {
    const update = () => get.setSelf(read());

    const arrive = () => {
      update();
      restoreScroll();
    };

    const onPopState = () => {
      const left =
        shown !== "" && toApp(new URL(shown)).pathname !== showing().pathname;

      const allowed = left ? ask() : true;

      if (allowed === true) {
        arrive();

        return;
      }

      // A pop can't be cancelled, so the page showing is put back while
      // `beforeLeave` asks, and swapped for where the pop went if it leaves
      const target = location.href;

      history.pushState(null, "", shown);

      if (allowed === false) return;

      void allowed.then((leave) => {
        if (!leave) return;

        history.replaceState(null, "", target);
        arrive();
      });
    };

    const onClick = (event: MouseEvent) => {
      const link = appLink(event);

      if (link === undefined) return;

      event.preventDefault();
      navigate(link.href);
    };

    history.scrollRestoration = "manual";
    window.addEventListener("pagehide", rememberScroll);
    window.addEventListener("popstate", onPopState);
    window.addEventListener(navigationEvent, update);
    document.addEventListener("click", onClick);
    restoreScroll();

    get.addFinalizer(() => {
      window.removeEventListener("pagehide", rememberScroll);
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener(navigationEvent, update);
      document.removeEventListener("click", onClick);
    });

    return read();
  }).pipe(Atom.keepAlive);

  /** Replaces some of the current route's search params, keeping the rest. */
  const updateSearch = <K extends keyof R & string>(
    current: LocationOf<R, K>,
    changes: SearchOf<R, K>,
    navigation: { readonly replace?: boolean } = {},
  ) => {
    navigate(
      href(current.name, {
        params: current.params,
        // Spread can't take a generic search type, so merge with assign
        search: Object.assign({}, current.search, changes),
      }),
      navigation,
    );
  };

  return {
    parse,
    href,
    navigate,
    currentLocation,
    updateSearch,
    section,
    scrollToSection,
  };
};
