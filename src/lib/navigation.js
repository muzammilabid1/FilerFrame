export function buildHref(to, params = {}, search = {}) {
  const pathname = to.replace(/\$([a-zA-Z][\w]*)/g, (_, key) => {
    if (params[key] === undefined || params[key] === null) throw new Error(`Missing route parameter: ${key}`);
    return encodeURIComponent(String(params[key]));
  });
  const query = new URLSearchParams(
    Object.entries(search).filter(([, value]) => value !== undefined && value !== null),
  );
  return `${pathname}${query.size ? `?${query}` : ""}`;
}
