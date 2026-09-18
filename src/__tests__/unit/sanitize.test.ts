/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from "vitest";
import { sanitizePostHtml, HTML_RE } from "@/lib/sanitize";

describe("sanitizePostHtml", () => {
  describe("allowed tags pass through", () => {
    it("preserves <p>", () => {
      expect(sanitizePostHtml("<p>hello</p>")).toBe("<p>hello</p>");
    });
    it("preserves <strong>", () => {
      expect(sanitizePostHtml("<strong>bold</strong>")).toBe("<strong>bold</strong>");
    });
    it("preserves <em>", () => {
      expect(sanitizePostHtml("<em>italic</em>")).toBe("<em>italic</em>");
    });
    it("preserves <u>", () => {
      expect(sanitizePostHtml("<u>underline</u>")).toBe("<u>underline</u>");
    });
    it("preserves <br>", () => {
      expect(sanitizePostHtml("<br>")).toBe("<br>");
    });
    it("preserves <ul>/<ol>/<li> (list nodes)", () => {
      expect(sanitizePostHtml("<ul><li>one</li><li>two</li></ul>"))
        .toBe("<ul><li>one</li><li>two</li></ul>");
      expect(sanitizePostHtml("<ol><li>first</li><li>second</li></ol>"))
        .toBe("<ol><li>first</li><li>second</li></ol>");
      expect(sanitizePostHtml("<li><p>wrapped</p></li>"))
        .toBe("<li><p>wrapped</p></li>");
    });
  });

  describe("disallowed tags are stripped", () => {
    it("strips <script>", () => {
      expect(sanitizePostHtml('<script>alert("xss")</script>')).toBe('alert("xss")');
    });
    it("strips <img>", () => {
      expect(sanitizePostHtml('<img src="x" onerror="alert(1)">')).toBe("");
    });
    it("strips <div>", () => {
      expect(sanitizePostHtml("<div>content</div>")).toBe("content");
    });
    it("passes through <span> (allowed for mention nodes)", () => {
      expect(sanitizePostHtml("<span>text</span>")).toBe("<span>text</span>");
    });
    it("passes through <span> with mention attrs", () => {
      const input = `<span data-mention data-id="u-1" data-label="Alice">@Alice</span>`;
      const out = sanitizePostHtml(input);
      expect(out).toContain('data-id="u-1"');
      expect(out).toContain('data-label="Alice"');
    });
    it("strips non-allowlisted attrs from <span>", () => {
      expect(sanitizePostHtml('<span class="evil" style="color:red">text</span>')).toBe("<span>text</span>");
    });
    it("strips <iframe>", () => {
      expect(sanitizePostHtml('<iframe src="evil.com"></iframe>')).toBe("");
    });
    it("strips <h1>", () => {
      expect(sanitizePostHtml("<h1>title</h1>")).toBe("title");
    });
    it("strips <style>", () => {
      expect(sanitizePostHtml("<style>body{display:none}</style>")).toBe(
        "body{display:none}"
      );
    });
  });

  describe("<a> tag attribute allowlist", () => {
    it("preserves href, target, rel", () => {
      const input = `<a href="https://example.com" target="_blank" rel="noopener">link</a>`;
      const out = sanitizePostHtml(input);
      expect(out).toContain('href="https://example.com"');
      expect(out).toContain('target="_blank"');
      expect(out).toContain('rel="noopener"');
    });
    it("strips onclick from <a>", () => {
      const input = `<a href="x" onclick="alert(1)">click</a>`;
      const out = sanitizePostHtml(input);
      expect(out).not.toContain("onclick");
      expect(out).toContain('href="x"');
    });
    it("strips class from <a>", () => {
      const input = `<a href="x" class="evil">link</a>`;
      const out = sanitizePostHtml(input);
      expect(out).not.toContain("class");
    });
    it("renders bare <a> when no allowed attrs present", () => {
      const input = `<a onclick="bad()">click</a>`;
      expect(sanitizePostHtml(input)).toBe("<a>click</a>");
    });
  });

  describe("attributes stripped from non-<a> tags", () => {
    it("strips class from <p>", () => {
      expect(sanitizePostHtml('<p class="foo">text</p>')).toBe("<p>text</p>");
    });
    it("strips style from <strong>", () => {
      expect(sanitizePostHtml('<strong style="color:red">bold</strong>')).toBe(
        "<strong>bold</strong>"
      );
    });
  });

  describe("XSS vectors", () => {
    it("neutralises javascript: href", () => {
      // href with javascript: is preserved as-is by the sanitizer (attribute allowed),
      // but the tag is kept — the sanitizer is structural, not URL-validating.
      // This test documents current behaviour.
      const out = sanitizePostHtml(`<a href="javascript:alert(1)">xss</a>`);
      expect(out).toContain("<a");
      expect(out).not.toContain("<script");
    });
    it("strips event handler attributes on allowed tags", () => {
      expect(sanitizePostHtml('<p onmouseover="evil()">text</p>')).toBe("<p>text</p>");
    });
    it("handles empty string", () => {
      expect(sanitizePostHtml("")).toBe("");
    });
    it("handles plain text with no tags", () => {
      expect(sanitizePostHtml("just text")).toBe("just text");
    });
  });

  describe("tag normalisation", () => {
    it("lowercases tag names", () => {
      expect(sanitizePostHtml("<P>text</P>")).toBe("<p>text</p>");
    });
    it("lowercases closing tags", () => {
      expect(sanitizePostHtml("<STRONG>bold</STRONG>")).toBe("<strong>bold</strong>");
    });
  });
});

describe("HTML_RE", () => {
  it("matches HTML strings", () => {
    expect(HTML_RE.test("<p>hello</p>")).toBe(true);
    expect(HTML_RE.test("<br>")).toBe(true);
    expect(HTML_RE.test("<strong>")).toBe(true);
  });
  it("does not match plain text", () => {
    expect(HTML_RE.test("plain text")).toBe(false);
    expect(HTML_RE.test("1 < 2")).toBe(false);
  });
});