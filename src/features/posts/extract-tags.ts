/**
 * Shared tag extractors for the post composer and edit form.
 *
 * TipTap serialises mention-style nodes as
 *   <span data-type="vattam-tag" data-id="..." data-label="...">
 *   <span data-type="topic-tag"  data-id="..." data-label="..." data-vattam-slug="...">
 * Attribute order varies by TipTap version, so we find each span by its
 * data-type and pull the other attributes independently (never in a fixed
 * order pattern) — see the ARCHITECTURE decisions log on attribute-order.
 */

export type TopicTag = { vattamId: string; label: string };

/**
 * Profile ids from `@mention` nodes. A mention span carries data-id like the
 * vattam-tag/topic-tag spans do, so we must EXCLUDE those two — otherwise a
 * co-tagged Vattam id becomes a mention recipient, fails the notifications→
 * profiles FK, and (in a batch insert) drops the real mention with it. Current
 * TipTap marks mentions data-type="mention"; older posts have no data-type, so
 * we accept any data-id span that isn't a vattam-tag or topic-tag.
 */
export function extractMentionIds(html: string): string[] {
  const ids: string[] = [];
  const spanRe = /<span([^>]*)>/g;
  let span: RegExpExecArray | null;
  while ((span = spanRe.exec(html)) !== null) {
    const attrs = span[1];
    if (attrs.includes('data-type="vattam-tag"') || attrs.includes('data-type="topic-tag"')) continue;
    const idMatch = attrs.match(/data-id="([^"]+)"/);
    if (idMatch) ids.push(idMatch[1]);
  }
  return [...new Set(ids)];
}

/** Parent-Vattam ids from explicit `#Vattam` tags. */
export function extractVattamIds(html: string): string[] {
  const ids: string[] = [];
  const spanRe = /<span([^>]*)>/g;
  let span: RegExpExecArray | null;
  while ((span = spanRe.exec(html)) !== null) {
    const attrs = span[1];
    if (!attrs.includes('data-type="vattam-tag"')) continue;
    const idMatch = attrs.match(/data-id="([^"]+)"/);
    if (idMatch) ids.push(idMatch[1]);
  }
  return [...new Set(ids)];
}

/** `##topic` tags — each carries the topic label and its parent Vattam id. */
export function extractTopicTags(html: string): TopicTag[] {
  const out: TopicTag[] = [];
  const spanRe = /<span([^>]*)>/g;
  let span: RegExpExecArray | null;
  while ((span = spanRe.exec(html)) !== null) {
    const attrs = span[1];
    if (!attrs.includes('data-type="topic-tag"')) continue;
    const vattamId = attrs.match(/data-id="([^"]+)"/)?.[1];
    const label = attrs.match(/data-label="([^"]+)"/)?.[1];
    if (vattamId && label) out.push({ vattamId, label });
  }
  return out;
}

/**
 * The deduped set of parent Vattam ids a post is tagged to — the union of
 * explicit `#Vattam` tags and the parents implied by `##topic` tags. This is
 * what seeds `post_vattams` (and therefore the Kalam), and what the composer's
 * "must tag a Vattam" gate counts.
 */
export function parentVattamIds(html: string): string[] {
  return [
    ...new Set([
      ...extractVattamIds(html),
      ...extractTopicTags(html).map((t) => t.vattamId),
    ]),
  ];
}
