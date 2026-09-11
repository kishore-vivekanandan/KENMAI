/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from "vitest";
import { renderMentions } from "@/lib/sanitize";

describe("renderMentions", () => {
  it("renders a mention span as a link to the person", () => {
    const html = '<span data-mention data-id="u1" data-label="Ravi">@Ravi</span>';
    expect(renderMentions(html)).toBe('<a href="/people/u1" class="k-mention-link">@Ravi</a>');
  });

  it("renders a vattam-tag span as a link to the vattam page", () => {
    const html = '<span data-type="vattam-tag" data-id="v1" data-label="Sports">#Sports</span>';
    expect(renderMentions(html)).toBe('<a href="/discovery/sports" class="k-vattam-tag-link">#Sports</a>');
  });

  it("renders a topic-tag span as a link to the parent vattam, showing ##Label", () => {
    const html = '<span data-type="topic-tag" data-id="v-ent" data-label="Startups" data-vattam-slug="entrepreneurship">##Startups</span>';
    expect(renderMentions(html)).toBe('<a href="/discovery/entrepreneurship" class="k-topic-tag-link">##Startups</a>');
  });

  it("uses the carried parent slug for the topic href, not the label", () => {
    // The topic label ("Web Development") is not a slug — the href must come
    // from data-vattam-slug ("technology"), not a slugified label.
    const html = '<span data-type="topic-tag" data-id="v-tech" data-label="Web Development" data-vattam-slug="technology">##Web Development</span>';
    expect(renderMentions(html)).toContain('href="/discovery/technology"');
    expect(renderMentions(html)).not.toContain("web-development");
  });

  it("renders mixed mention, vattam, and topic tags in one body", () => {
    const html =
      '<span data-mention data-id="u1" data-label="Ravi">@Ravi</span> ' +
      '<span data-type="vattam-tag" data-id="v1" data-label="Sports">#Sports</span> ' +
      '<span data-type="topic-tag" data-id="v-ent" data-label="SaaS" data-vattam-slug="entrepreneurship">##SaaS</span>';
    const out = renderMentions(html);
    expect(out).toContain('href="/people/u1"');
    expect(out).toContain('href="/discovery/sports"');
    expect(out).toContain('href="/discovery/entrepreneurship"');
    expect(out).toContain(">##SaaS<");
  });
});