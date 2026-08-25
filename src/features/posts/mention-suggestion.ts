"use client";

import { ReactRenderer } from "@tiptap/react";
import { MentionList, type MentionItem, type MentionListRef } from "./mention-list";

type SuggestionProps = {
  editor: unknown;
  clientRect?: (() => DOMRect | null) | null;
  [key: string]: unknown;
};

export function buildMentionSuggestion() {
  return {
    items: async ({ query }: { query: string }): Promise<MentionItem[]> => {
      try {
        const res = await fetch(`/api/mentions?q=${encodeURIComponent(query)}`);
        if (!res.ok) return [];
        return await res.json();
      } catch {
        return [];
      }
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
        onStart(props: SuggestionProps) {
          wrapper = document.createElement("div");
          wrapper.style.cssText = "position:absolute;z-index:9999;";
          document.body.appendChild(wrapper);
          component = new ReactRenderer(MentionList as any, {
            props,
            editor: props.editor as import("@tiptap/core").Editor,
          });
          wrapper.appendChild(component.element);
          position(props.clientRect);
        },

        onUpdate(props: SuggestionProps) {
          component.updateProps(props);
          position(props.clientRect);
        },

        onKeyDown(props: { event: KeyboardEvent }) {
          if (props.event.key === "Escape") {
            wrapper.style.display = "none";
            return true;
          }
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
