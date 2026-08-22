import { Fragment, type ReactNode } from "react";

// Matches http(s) URLs. Deliberately simple — good enough for linkifying
// user text without pulling in a dependency.
const URL_RE = /(https?:\/\/[^\s]+)/g;

/**
 * Renders text with any http(s) URLs turned into links. Safe by construction —
 * splits the string and builds React elements, never dangerouslySetInnerHTML.
 */
export function linkify(text: string): ReactNode {
  const parts = text.split(URL_RE);
  return parts.map((part, i) => {
    if (part.match(URL_RE)) {
      return (
        <a
          key={i}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 underline dark:text-blue-400"
        >
          {part}
        </a>
      );
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}
