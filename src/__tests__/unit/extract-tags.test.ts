/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from "vitest";
import { extractVattamIds, extractTopicTags, parentVattamIds, extractMentionIds } from "@/features/posts/extract-tags";

// TipTap serialises tags as spans; attribute order varies by version, so these
// tests deliberately vary the order to guard the order-independent extraction.

describe("extractVattamIds", () => {
  it("returns an empty array when there are no vattam tags", () => {
    expect(extractVattamIds("<p>plain text</p>")).toEqual([]);
  });

  it("extracts the id from a vattam-tag span", () => {
    const html = '<p><span data-type="vattam-tag" data-id="v1" data-label="Sports">#Sports</span></p>';
    expect(extractVattamIds(html)).toEqual(["v1"]);
  });

  it("extracts regardless of attribute order", () => {
    const html = '<span data-id="v2" data-label="Arts" data-type="vattam-tag">#Arts</span>';
    expect(extractVattamIds(html)).toEqual(["v2"]);
  });

  it("dedupes repeated ids", () => {
    const html =
      '<span data-type="vattam-tag" data-id="v1" data-label="Sports">#Sports</span>' +
      '<span data-type="vattam-tag" data-id="v1" data-label="Sports">#Sports</span>';
    expect(extractVattamIds(html)).toEqual(["v1"]);
  });

  it("ignores topic-tag spans", () => {
    const html = '<span data-type="topic-tag" data-id="v1" data-label="Running" data-vattam-slug="sports">##Running</span>';
    expect(extractVattamIds(html)).toEqual([]);
  });
});

describe("extractTopicTags", () => {
  it("returns an empty array when there are no topic tags", () => {
    expect(extractTopicTags("<p>plain</p>")).toEqual([]);
  });

  it("extracts the parent vattam id and topic label", () => {
    const html = '<span data-type="topic-tag" data-id="v-ent" data-label="Startups" data-vattam-slug="entrepreneurship">##Startups</span>';
    expect(extractTopicTags(html)).toEqual([{ vattamId: "v-ent", label: "Startups" }]);
  });

  it("extracts regardless of attribute order", () => {
    const html = '<span data-vattam-slug="sports" data-label="Running" data-type="topic-tag" data-id="v-sp">##Running</span>';
    expect(extractTopicTags(html)).toEqual([{ vattamId: "v-sp", label: "Running" }]);
  });

  it("ignores vattam-tag spans", () => {
    const html = '<span data-type="vattam-tag" data-id="v1" data-label="Sports">#Sports</span>';
    expect(extractTopicTags(html)).toEqual([]);
  });
});

describe("parentVattamIds", () => {
  it("unions explicit vattam tags and topic-tag parents, deduped", () => {
    const html =
      '<span data-type="vattam-tag" data-id="v1" data-label="Sports">#Sports</span>' +
      '<span data-type="topic-tag" data-id="v2" data-label="Startups" data-vattam-slug="entrepreneurship">##Startups</span>' +
      '<span data-type="topic-tag" data-id="v1" data-label="Running" data-vattam-slug="sports">##Running</span>';
    expect(parentVattamIds(html).sort()).toEqual(["v1", "v2"]);
  });

  it("returns the parent from a topic tag alone (## satisfies the vattam requirement)", () => {
    const html = '<span data-type="topic-tag" data-id="v-ent" data-label="SaaS" data-vattam-slug="entrepreneurship">##SaaS</span>';
    expect(parentVattamIds(html)).toEqual(["v-ent"]);
  });
});

describe("extractMentionIds", () => {
  it("returns an empty array when there are no mentions", () => {
    expect(extractMentionIds("<p>plain text</p>")).toEqual([]);
  });

  it("extracts the profile id from a current-format mention span", () => {
    const html = '<p><span data-type="mention" data-id="p1" data-label="Suma">@Suma</span></p>';
    expect(extractMentionIds(html)).toEqual(["p1"]);
  });

  it("extracts a legacy mention span that has no data-type", () => {
    const html = '<p><span data-id="p2" data-label="Suma">@Suma</span></p>';
    expect(extractMentionIds(html)).toEqual(["p2"]);
  });

  it("ignores a co-tagged Vattam — regression: a mention beside a #Vattam", () => {
    // The bug: extracting every data-id pulled the Vattam id too, which then
    // failed the notifications→profiles FK and dropped the real mention with it.
    const html =
      '<p>Test <span data-type="mention" data-id="suma-1" data-label="Suma">@Suma</span> ' +
      '<span data-type="vattam-tag" data-id="books-1" data-label="Books">#Books</span></p>';
    expect(extractMentionIds(html)).toEqual(["suma-1"]);
  });

  it("ignores a co-tagged topic (##) span", () => {
    const html =
      '<span data-type="mention" data-id="p3" data-label="Ravi">@Ravi</span>' +
      '<span data-type="topic-tag" data-id="v9" data-label="SaaS" data-vattam-slug="ent">##SaaS</span>';
    expect(extractMentionIds(html)).toEqual(["p3"]);
  });

  it("dedupes a person mentioned twice", () => {
    const html =
      '<span data-type="mention" data-id="p1" data-label="Suma">@Suma</span>' +
      '<span data-type="mention" data-id="p1" data-label="Suma">@Suma</span>';
    expect(extractMentionIds(html)).toEqual(["p1"]);
  });
});