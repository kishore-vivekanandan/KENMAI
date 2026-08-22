"use client";

import { useActionState } from "react";
import { updateProfile, type ActionResult } from "./actions";

type ProfileFormProps = {
  displayName: string | null;
  headline: string | null;
  location: string | null;
  bio: string | null;
};

// `undefined` distinguishes "not yet submitted" from a submit that returned
// no error, so the "Saved" note only appears after an actual save.
const initialState: ActionResult | undefined = undefined;

const inputClass =
  "rounded-lg border border-black/[.12] bg-white px-3 py-2 text-sm text-black outline-none focus:border-black/40 dark:border-white/[.16] dark:bg-transparent dark:text-zinc-100 dark:focus:border-white/40";

export function ProfileForm({
  displayName,
  headline,
  location,
  bio,
}: ProfileFormProps) {
  const [state, formAction, isPending] = useActionState(
    updateProfile,
    initialState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm font-medium">
        Name
        <input
          name="display_name"
          defaultValue={displayName ?? ""}
          placeholder="Your name"
          className={inputClass}
        />
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Headline
        <input
          name="headline"
          defaultValue={headline ?? ""}
          placeholder="e.g. Building Kaenmai · ex-SAP"
          className={inputClass}
        />
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Location
        <input
          name="location"
          defaultValue={location ?? ""}
          placeholder="e.g. Frankfurt, Germany"
          className={inputClass}
        />
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Bio
        <textarea
          name="bio"
          defaultValue={bio ?? ""}
          placeholder="A sentence about you."
          rows={3}
          className={inputClass}
        />
      </label>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={isPending}
          className="flex h-10 items-center justify-center rounded-full bg-foreground px-5 text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {isPending ? "Saving…" : "Save profile"}
        </button>
        {state?.error === null && !isPending && (
          <span className="text-sm text-green-600 dark:text-green-400">
            Saved
          </span>
        )}
        {state?.error && (
          <span role="alert" className="text-sm text-red-600 dark:text-red-400">
            {state.error}
          </span>
        )}
      </div>
    </form>
  );
}
