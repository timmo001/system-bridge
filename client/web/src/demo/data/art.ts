/** Pictures drawn here, as data URIs, so nothing is fetched. */
const svg = (content: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${content}</svg>`,
  )}`;

/** Cover art: a sun over hills. */
export const cover = (sky: string, sun: string, hills: string) =>
  svg(
    `<rect width="64" height="64" fill="${sky}"/>` +
      `<circle cx="42" cy="22" r="10" fill="${sun}"/>` +
      `<path d="M0 46Q16 30 32 44T64 40V64H0Z" fill="${hills}"/>`,
  );

/** A head and shoulders on a plain background. */
export const avatar = (background: string) =>
  svg(
    `<rect width="64" height="64" fill="${background}"/>` +
      `<circle cx="32" cy="25" r="11" fill="#fff"/>` +
      `<path d="M10 64c0-15 10-23 22-23s22 8 22 23Z" fill="#fff"/>`,
  );
