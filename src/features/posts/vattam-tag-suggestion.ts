"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */

import { ReactRenderer } from "@tiptap/react";
import { findSuggestionMatch, type SuggestionProps, type SuggestionKeyDownProps, type Trigger, type SuggestionMatch } from "@tiptap/suggestion";
import { VattamList, type VattamListRef } from "./vattam-list";

export type VattamItem = { id: string; name: string; emoji: string | null; slug: string };

/**
 * The `#` (Vattam) trigger must NOT fire for `##` (which is the topic trigger).
 * TipTap runs each suggester's matcher independently, so given `##` the default
 * `#` matcher would still match — showing the Vattam dropdown on top of the
 * topic one. Reject the match when the matched `#` is the second `#` of a `##`
 * (the char before it is `#`) or is immediately followed by another `#`.
 */
function vattamFindMatch(config: Trigger): SuggestionMatch {
  const match = findSuggestionMatch(config);
  if (!match) return null;
  const { $position } = config;
  const from = Math.max(0, match.range.from - 1);
  const charBefore = $position.doc.textBetween(from, match.range.from, undefined, "￼");
  const secondChar = match.text[1];
  if (charBefore === "#" || secondChar === "#") return null;
  return match;
}

export function buildVattamSuggestion(vattams: VattamItem[]) {
  return {
    char: "#",
    findSuggestionMatch: vattamFindMatch,
    items: ({ query }: { query: string }): VattamItem[] => {
      const q = query.toLowerCase();
      return vattams
        .filter((v) => v.name.toLowerCase().includes(q))
        .map((v) => ({ id: v.id, name: v.name, emoji: v.emoji, slug: v.slug }))
        .slice(0, 8);
    },

    render: () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let component: any;
      let wrapper: HTMLDivElement;

      function position(clientRect: (() => DOMRect | null) | null | undefined) {
        const rect = clientRect?.();
        if (!rect || !wrapper) return;
        wrapper.style.top = `${rect.bottom + window.scrollY + 4}px`;
        wrapper.style.left = `${rect.left + window.scrollX}px`;
      }

      return {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        onStart(props: SuggestionProps<VattamItem, unknown>) {
          wrapper = document.createElement("div");
          wrapper.style.cssText = "position:absolute;z-index:9999;";
          document.body.appendChild(wrapper);
          component = new ReactRenderer(VattamList as any, { props, editor: props.editor });
          wrapper.appendChild(component.element);
          position(props.clientRect);
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        onUpdate(props: SuggestionProps<VattamItem, unknown>) {
          component.updateProps(props);
          position(props.clientRect);
        },
        onKeyDown(props: SuggestionKeyDownProps) {
          if (props.event.key === "Escape") { wrapper.style.display = "none"; return true; }
          return component.ref?.onKeyDown(props) ?? false;
        },
        onExit() {
          wrapper.remove();
          component.destroy();
        },
      };
    },
  };
}
