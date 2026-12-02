export function parseCallback(url: string, expected: string) {
  const link = new URL(url),
    target = new URL(expected);
  if (
    link.protocol !== target.protocol ||
    link.host !== target.host ||
    link.pathname.replace(/\/$/, "") !== target.pathname.replace(/\/$/, "")
  )
    return null;
  const failure = link.searchParams.get("error_description");
  if (failure) throw new Error(failure);
  const code = link.searchParams.get("code");
  return code
    ? { code, recovery: link.searchParams.get("flow") === "recovery" }
    : null;
}
