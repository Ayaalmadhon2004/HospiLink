interface ReturnTarget {
  pathname: string;
  search: string;
}

/**
 * Where to go after sign-in: the page that asked for it, else the dashboard. An address opened as `//other.site/x`
 * has the pathname `//other.site/x`, which the browser would load as another site, so leading slashes collapse to one.
 */
export const returnPath = (from: ReturnTarget | undefined): string =>
  from ? `${from.pathname.replace(/^[\\/]+/, '/')}${from.search}` : '/dashboard';
