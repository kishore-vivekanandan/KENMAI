"use client";

import { useActionState, useEffect, useState } from "react";
import { addAffiliation, type ActionResult } from "./actions";
import {
  ORGANIZATION_KINDS,
  type OrganizationKind,
} from "@/lib/types/affiliations";

type Suggestion = { id: string; name: string; kind: OrganizationKind };

const KIND_LABEL: Record<OrganizationKind, string> = {
  company: "Company",
  university: "University",
  school: "School",
  community: "Community",
  sport: "Sport",
};

// The stored column is `role`, but what it means depends on the kind — a
// "degree" at a university, a "club" in a sport, etc. Adapt the label and
// placeholder so the field reads naturally.
const ROLE_FIELD: Record<OrganizationKind, { label: string; placeholder: string }> = {
  company: { label: "Role", placeholder: "e.g. Software Engineer" },
  university: { label: "Degree", placeholder: "e.g. M.Sc. Computer Science" },
  school: { label: "Major", placeholder: "e.g. Science stream" },
  community: { label: "Role", placeholder: "e.g. Organizer" },
  sport: { label: "Club", placeholder: "e.g. City Football Club" },
};

const initialState: ActionResult | undefined = undefined;

const inputClass =
  "rounded-lg border border-black/[.12] bg-white px-3 py-2 text-sm text-black outline-none focus:border-black/40 dark:border-white/[.16] dark:bg-transparent dark:text-zinc-100 dark:focus:border-white/40";

export function AddAffiliation() {
  const [state, formAction, isPending] = useActionState(
    addAffiliation,
    initialState,
  );

  // Remount the fields on each successful add so they reset to blank. There is
  // no completion callback on useActionState, so we watch the result and bump a
  // key; the disabled rule is the documented "reset state on result change"
  // case, which has no cleaner expression with this hook.
  const [successKey, setSuccessKey] = useState(0);
  useEffect(() => {
    if (state?.error === null) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSuccessKey((k) => k + 1);
    }
  }, [state]);

  return (
    <AddAffiliationFields
      key={successKey}
      formAction={formAction}
      isPending={isPending}
      error={state?.error ?? null}
    />
  );
}

function AddAffiliationFields({
  formAction,
  isPending,
  error,
}: {
  formAction: (formData: FormData) => void;
  isPending: boolean;
  error: string | null;
}) {
  const [kind, setKind] = useState<OrganizationKind>("company");
  const [orgName, setOrgName] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isCurrent, setIsCurrent] = useState(false);

  // Debounced autocomplete against existing organizations of this kind.
  useEffect(() => {
    const q = orgName.trim();
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      if (q.length < 2) {
        setSuggestions([]);
        return;
      }
      try {
        const res = await fetch(
          `/api/organizations/search?q=${encodeURIComponent(q)}&kind=${kind}`,
          { signal: controller.signal },
        );
        const data = await res.json();
        setSuggestions(data.organizations ?? []);
      } catch {
        // Aborted or failed — leave suggestions as-is.
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [orgName, kind]);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Type
          <select
            name="kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as OrganizationKind)}
            className={inputClass}
          >
            {ORGANIZATION_KINDS.map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </label>

        <label className="relative flex flex-col gap-1 text-sm font-medium">
          Organization
          <input
            name="org_name"
            value={orgName}
            onChange={(e) => {
              setOrgName(e.target.value);
              setShowSuggestions(true);
            }}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
            placeholder="e.g. SAP"
            autoComplete="off"
            className={inputClass}
          />
          {showSuggestions && suggestions.length > 0 && (
            <ul className="absolute top-full z-10 mt-1 w-full overflow-hidden rounded-lg border border-black/[.12] bg-white shadow-lg dark:border-white/[.16] dark:bg-zinc-900">
              {suggestions.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      // onMouseDown fires before the input's onBlur.
                      e.preventDefault();
                      setOrgName(s.name);
                      setShowSuggestions(false);
                    }}
                    className="flex w-full items-center px-3 py-2 text-left text-sm hover:bg-black/[.05] dark:hover:bg-white/[.08]"
                  >
                    {s.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm font-medium">
        {ROLE_FIELD[kind].label}{" "}
        <span className="font-normal text-zinc-400">(optional)</span>
        <input
          name="role"
          placeholder={ROLE_FIELD[kind].placeholder}
          className={inputClass}
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium">
          From <span className="font-normal text-zinc-400">(optional)</span>
          <input type="date" name="started_on" className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          To
          <input
            type="date"
            name="ended_on"
            disabled={isCurrent}
            className={`${inputClass} disabled:opacity-50`}
          />
        </label>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="is_current"
          checked={isCurrent}
          onChange={(e) => setIsCurrent(e.target.checked)}
        />
        I&rsquo;m currently here
      </label>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={isPending}
          className="flex h-10 items-center justify-center rounded-full bg-foreground px-5 text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {isPending ? "Adding…" : "Add affiliation"}
        </button>
        {error && (
          <span role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </span>
        )}
      </div>
    </form>
  );
}
