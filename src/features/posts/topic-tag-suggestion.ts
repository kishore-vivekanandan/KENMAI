"use client";

import { ReactRenderer } from "@tiptap/react";
import type { SuggestionProps, SuggestionKeyDownProps } from "@tiptap/suggestion";
import { TopicList, type TopicListRef } from "./topic-list";

/** A topic offered by the `##` autocomplete, carrying its parent Vattam. */
export type TopicItem = {
  topic: string;
  vattamId: string;
  vattamName: string;
  vattamSlug: string;
  emoji: string | null;
};

export function buildTopicSuggestion(topics: TopicItem[]) {
  return {
    // Two-char trigger. `#` alone stays the Vattam trigger; `##` is topics.
    // The Vattam suggester's findSuggestionMatch override prevents the two
    // from fighting over the leading `#` (see vattam-tag-suggestion.ts).
    char: "##",
    items: ({ query }: { query: string }): TopicItem[] => {
      const q = query.toLowerCase();
      return topics.filter((t) => t.topic.toLowerCase().includes(q)).slice(0, 8);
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
        onStart(props: SuggestionProps<TopicItem, any>) {
          wrapper = document.createElement("div");
          wrapper.style.cssText = "position:absolute;z-index:9999;";
          document.body.appendChild(wrapper);
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          component = new ReactRenderer(TopicList as any, { props, editor: props.editor });
          wrapper.appendChild(component.element);
          position(props.clientRect);
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        onUpdate(props: SuggestionProps<TopicItem, any>) {
          component.updateProps(props);
          position(props.clientRect);
        },
        onKeyDown(props: SuggestionKeyDownProps) {
          if (props.event.key === "Escape") { wrapper.style.display = "none"; return true; }
          return (component.ref as TopicListRef | null)?.onKeyDown(props) ?? false;
        },
        onExit() {
          wrapper.remove();
          component.destroy();
        },
      };
    },
  };
}
