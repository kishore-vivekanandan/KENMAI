"use client";

import { ReactRenderer } from "@tiptap/react";
import type { SuggestionProps, SuggestionKeyDownProps } from "@tiptap/suggestion";
import { VattamList, type VattamListRef } from "./vattam-list";
import type { Vattam } from "@/lib/types/vattam";

export type VattamItem = { id: string; name: string; emoji: string | null; slug: string };

export function buildVattamSuggestion(vattams: Vattam[]) {
  return {
    char: "#",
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
        onStart(props: SuggestionProps<VattamItem, any>) {
          wrapper = document.createElement("div");
          wrapper.style.cssText = "position:absolute;z-index:9999;";
          document.body.appendChild(wrapper);
          component = new ReactRenderer(VattamList as any, { props, editor: props.editor });
          wrapper.appendChild(component.element);
          position(props.clientRect);
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        onUpdate(props: SuggestionProps<VattamItem, any>) {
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
