"use server";

import { revalidatePath } from "next/cache";
import { sanitizePostHtml, HTML_RE } from "@/lib/sanitize";
import { createClient } from "@/lib/supabase/server";
import { auth } from "@/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { RATE_LIMITS, AFFILIATION_TRUST } from "@/lib/constants";
import { REACTION_KINDS, type ReactionKind } from "@/lib/types/posts";
import type { TopicTag } from "./extract-tags";
import { extractMentionIds } from "./extract-tags";
import { POST_MAX } from "./constants";

export type ActionResult = { error: string } | { error: null };

const COMMENT_MAX = 2000;

async function currentUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

async function notifyMentions(supabase: ReturnType<typeof createClient>, actorId: string, entityId: string, mentionedIds: string[]) {
  const targets = mentionedIds.filter((id) => id !== actorId);
  if (targets.length === 0) return;
  // Insert per recipient rather than as one batch: a single invalid recipient
  // (e.g. an id that isn't a profile) would otherwise fail the whole batch on
  // the notifications→profiles FK and drop every valid mention with it. Failures
  // are logged, never swallowed, and never block the post.
  const results = await Promise.all(
    targets.map((recipientId) =>
      supabase.from("notifications").insert({
        recipient_id: recipientId,
        actor_id: actorId,
        type: "post_mention",
        entity_id: entityId,
        entity_type: "post",
      }),
    ),
  );
  results.forEach((res, i) => {
    if (res.error) {
      console.error(`notifyMentions: failed to notify ${targets[i]}: ${res.error.message}`);
    }
  });
}

const KALAM_MATCH_LIMIT = 5;

/**
 * Notifies the best-matched people when an Ask/Offer is posted to a Vattam:
 * an Ask reaches affiliated members who can help there; an Offer reaches
 * affiliated members who want to learn there. Strictly affiliation-gated and
 * capped per Vattam (see the kalam_match_recipients RPC). Best-effort — a
 * matching failure never blocks the post. Excludes anyone already notified via
 * an @mention on the same post to avoid double-pinging.
 */
async function notifyKalamMatches(
  supabase: ReturnType<typeof createClient>,
  actorId: string,
  postId: string,
  vattamIds: string[],
  intent: string | null,
  excludeIds: string[],
) {
  if (intent !== "ask" && intent !== "offer") return;

  const recipients = new Set<string>();
  for (const vattamId of vattamIds) {
    const { data } = await supabase.rpc("kalam_match_recipients", {
      p_author_id: actorId,
      p_vattam_id: vattamId,
      p_intent: intent,
      p_limit: KALAM_MATCH_LIMIT,
    });
    for (const row of (data ?? []) as { profile_id: string }[]) {
      if (row.profile_id !== actorId && !excludeIds.includes(row.profile_id)) {
        recipients.add(row.profile_id);
      }
    }
  }
  if (recipients.size === 0) return;

  await supabase.from("notifications").insert(
    [...recipients].map((recipientId) => ({
      recipient_id: recipientId,
      actor_id: actorId,
      type: "kalam_match",
      entity_id: postId,
      entity_type: "post",
    }))
  );
}

export async function createPost(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };

  let body = String(formData.get("body") ?? "").trim();
  if (!body) return { error: "Write something first." };

  if (HTML_RE.test(body)) {
    body = sanitizePostHtml(body);
    const plainText = body.replace(/<[^>]*>/g, "").trim();
    if (!plainText) return { error: "Write something first." };
    if (plainText.length > POST_MAX) return { error: `Post exceeds ${POST_MAX} characters.` };
  } else {
    if (body.length > POST_MAX) body = body.slice(0, POST_MAX);
  }

  const rawVattamIds = String(formData.get("vattam_ids") ?? "").trim();
  const explicitVattamIds = rawVattamIds ? rawVattamIds.split(",").map((s) => s.trim()).filter(Boolean) : [];

  // `##topic` tags: each carries its parent Vattam id. A topic implies its
  // parent Vattam, so we fold those parents into the Vattam set — this makes a
  // `##topic`-only post satisfy the "tag at least one Vattam" rule and lands
  // the post in that Vattam's Kalam (via post_vattams) with no RPC change.
  let topicTags: TopicTag[] = [];
  try {
    const rawTopics = String(formData.get("topics") ?? "");
    if (rawTopics) topicTags = JSON.parse(rawTopics) as TopicTag[];
  } catch {
    topicTags = [];
  }
  const vattamIds = [...new Set([...explicitVattamIds, ...topicTags.map((t) => t.vattamId)])];
  if (vattamIds.length === 0) return { error: "Tag at least one Vattam with # or a topic with ##." };

  // Optional Kalam intent. Ignored (stored null) unless it's one of the valid
  // values — a stray/absent value degrades gracefully to a plain tagged post.
  const rawIntent = String(formData.get("intent") ?? "").trim();
  const intent = (["ask", "offer", "share"] as const).includes(rawIntent as never)
    ? rawIntent
    : null;

  const supabase = createClient();
  const limited = await checkRateLimit(supabase, RATE_LIMITS.createPost, uid);
  if (limited) return limited;

  // Kalam injection gate (plan slice 8): an intent-typed post (Ask/Offer/Share)
  // is the consent-free write into a circle that notifies affiliated strangers,
  // so it requires the author to be community-verified somewhere — >= 1 T1
  // affiliation. Plain tagged posts (intent null) are unaffected. A pure forger
  // with only self-claimed (T0) affiliations is blocked here.
  if (AFFILIATION_TRUST.KALAM_REQUIRES_T1 && intent) {
    const { count } = await supabase
      .from("affiliations")
      .select("id", { count: "exact", head: true })
      .eq("profile_id", uid)
      .eq("verification_tier", "T1");
    if ((count ?? 0) === 0) {
      return {
        error:
          "Posting an Ask, Offer, or Share needs a confirmed affiliation. Ask your connections to confirm at least one of your affiliations from your profile.",
      };
    }
  }

  const { data: post, error } = await supabase
    .from("posts")
    .insert({ author_id: uid, body, intent })
    .select("id")
    .single();
  if (error) return { error: error.message };

  // Insert vattam tags (the deduped parent set — # tags + ## topic parents).
  if (vattamIds.length > 0) {
    await supabase.from("post_vattams").insert(
      vattamIds.map((vattam_id) => ({ post_id: post.id, vattam_id }))
    );
  }

  // Record which topic(s) were tagged, deduped on (vattam_id, topic) to respect
  // the post_topics PK. Best-effort, like the vattam-tag insert above.
  if (topicTags.length > 0) {
    const topicRows = [
      ...new Map(
        topicTags.map((t) => [`${t.vattamId}::${t.label}`, { post_id: post.id, vattam_id: t.vattamId, topic: t.label }])
      ).values(),
    ];
    await supabase.from("post_topics").insert(topicRows);
  }

  const mentionedIds = extractMentionIds(body);
  if (mentionedIds.length > 0) await notifyMentions(supabase, uid, post.id, mentionedIds);

  // Kalam match notifications (Ask→helpers, Offer→learners), affiliation-gated.
  await notifyKalamMatches(supabase, uid, post.id, vattamIds, intent, mentionedIds);

  revalidatePath("/feed");
  return { error: null };
}

export async function updatePost(
  postId: string,
  body: string,
  vattamIds: string[] = [],
  topics: TopicTag[] = [],
): Promise<ActionResult> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };

  let sanitized = body.trim();
  if (!sanitized) return { error: "Write something first." };

  if (HTML_RE.test(sanitized)) {
    sanitized = sanitizePostHtml(sanitized);
    const plainText = sanitized.replace(/<[^>]*>/g, "").trim();
    if (!plainText) return { error: "Write something first." };
    if (plainText.length > POST_MAX) return { error: `Post exceeds ${POST_MAX} characters.` };
  } else {
    if (sanitized.length > POST_MAX) sanitized = sanitized.slice(0, POST_MAX);
  }

  // Fold topic parents into the Vattam set, same as createPost.
  const allVattamIds = [...new Set([...vattamIds, ...topics.map((t) => t.vattamId)])];

  const supabase = createClient();
  const { error } = await supabase
    .from("posts")
    .update({ body: sanitized })
    .eq("id", postId)
    .eq("author_id", uid);
  if (error) return { error: error.message };

  // Replace vattam tags — delete existing then insert new
  await supabase.from("post_vattams").delete().eq("post_id", postId);
  if (allVattamIds.length > 0) {
    await supabase.from("post_vattams").insert(
      allVattamIds.map((vattam_id) => ({ post_id: postId, vattam_id }))
    );
  }

  // Replace topic tags the same way.
  await supabase.from("post_topics").delete().eq("post_id", postId);
  if (topics.length > 0) {
    const topicRows = [
      ...new Map(
        topics.map((t) => [`${t.vattamId}::${t.label}`, { post_id: postId, vattam_id: t.vattamId, topic: t.label }])
      ).values(),
    ];
    await supabase.from("post_topics").insert(topicRows);
  }

  revalidatePath("/feed");
  revalidatePath(`/feed/${postId}`);
  return { error: null };
}

export async function deletePost(postId: string): Promise<ActionResult> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };

  const supabase = createClient();
  const { error } = await supabase
    .from("posts")
    .delete()
    .eq("id", postId)
    .eq("author_id", uid);
  if (error) return { error: error.message };

  revalidatePath("/feed");
  return { error: null };
}

export async function addComment(
  postId: string,
  body: string,
): Promise<ActionResult> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };

  const trimmed = body.trim();
  if (!trimmed) return { error: "Write something first." };

  const supabase = createClient();
  const limited = await checkRateLimit(supabase, RATE_LIMITS.addComment, uid);
  if (limited) return limited;

  const { error } = await supabase.from("comments").insert({
    post_id: postId,
    author_id: uid,
    body: trimmed.slice(0, COMMENT_MAX),
  });
  if (error) return { error: error.message };

  const mentionedIds = extractMentionIds(trimmed);
  if (mentionedIds.length > 0) await notifyMentions(supabase, uid, postId, mentionedIds);

  revalidatePath(`/feed/${postId}`);
  revalidatePath("/feed");
  return { error: null };
}

export async function deleteComment(
  commentId: string,
  postId: string,
): Promise<ActionResult> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };

  const supabase = createClient();
  const { error } = await supabase
    .from("comments")
    .delete()
    .eq("id", commentId)
    .eq("author_id", uid);
  if (error) return { error: error.message };

  revalidatePath(`/feed/${postId}`);
  return { error: null };
}

/**
 * Sets, changes, or clears the current user's reaction on a post. Reacting
 * with the same kind again removes it (toggle); a different kind replaces it.
 */
export async function react(
  postId: string,
  kind: ReactionKind,
): Promise<ActionResult> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };
  if (!REACTION_KINDS.some((r) => r.kind === kind)) {
    return { error: "Unknown reaction." };
  }

  const supabase = createClient();

  const { data: existing } = await supabase
    .from("reactions")
    .select("id, kind")
    .eq("profile_id", uid)
    .eq("post_id", postId)
    .maybeSingle();

  let error;
  if (!existing) {
    ({ error } = await supabase
      .from("reactions")
      .insert({ profile_id: uid, post_id: postId, kind }));
  } else if (existing.kind === kind) {
    ({ error } = await supabase.from("reactions").delete().eq("id", existing.id));
  } else {
    ({ error } = await supabase
      .from("reactions")
      .update({ kind })
      .eq("id", existing.id));
  }
  if (error) return { error: error.message };

  revalidatePath("/feed");
  revalidatePath(`/feed/${postId}`);
  return { error: null };
}
