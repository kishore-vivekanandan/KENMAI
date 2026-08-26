/**
 * Minimal allowlist HTML sanitizer — no external dependencies.
 * Only allows the tags and attributes needed for rich text posts.
 * Safe to run in both Node.js (server components, server actions) and browser.
 */

const ALLOWED_TAGS = new Set(["p", "strong", "em", "u", "a", "br", "span"]);
const ALLOWED_ATTR: Record<string, Set<string>> = {
  a: new Set(["href", "target", "rel"]),
  // mention nodes serialise as <span data-mention data-id="..." data-label="...">
  // vattam-tag nodes serialise as <span data-type="vattam-tag" data-id="..." data-label="...">
  span: new Set(["data-mention", "data-id", "data-label", "data-type"]),
};

export function sanitizePostHtml(html: string): string {
  return html.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)[^>]*>/g, (match, tag: string) => {
    const lower = tag.toLowerCase();
    if (!ALLOWED_TAGS.has(lower)) return "";
    if (match.startsWith("</")) return `</${lower}>`;
    const allowed = ALLOWED_ATTR[lower];
    if (!allowed) return `<${lower}>`;
    const attrs = [...match.matchAll(/([a-zA-Z-]+)="([^"]*)"/g)]
      .filter(([, name]) => allowed.has(name.toLowerCase()))
      .map(([, name, val]) => `${name.toLowerCase()}="${val}"`)
      .join(" ");
    return attrs ? `<${lower} ${attrs}>` : `<${lower}>`;
  });
}

export const HTML_RE = /<[a-z][\s\S]*>/i;

export function renderMentions(html: string): string {
  let out = html.replace(
    /<span[^>]*data-mention[^>]*data-id="([^"]*)"[^>]*data-label="([^"]*)"[^>]*>.*?<\/span>/g,
    (_m, id: string, label: string) => `<a href="/people/${id}" class="k-mention-link">@${label}</a>`
  );
  out = out.replace(
    /<span[^>]*data-type="vattam-tag"[^>]*data-id="([^"]*)"[^>]*data-label="([^"]*)"[^>]*>.*?<\/span>/g,
    (_m, _id: string, label: string) => `<a href="/discovery/${label.toLowerCase().replace(/\s+/g, "-")}" class="k-vattam-tag-link">#${label}</a>`
  );
  return out;
}
