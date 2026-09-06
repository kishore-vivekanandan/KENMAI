"use server";

import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";

export async function exportMyData(): Promise<{ error: string } | { data: string; filename: string }> {
  const session = await auth();
  if (!session?.user) return { error: "You must be signed in." };
  const userId = session.user.id;
  const supabase = createClient();

  const [
    { data: profile },
    { data: affiliations },
    { data: skills },
    { data: posts },
    { data: comments },
    { data: reactions },
    { data: connections },
    { data: following },
    { data: followers },
    { data: vattamMemberships },
    { data: messagesSent },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, headline, location, bio, avatar_url, created_at")
      .eq("id", userId)
      .single(),

    supabase
      .from("affiliations")
      .select("role, started_on, ended_on, created_at, organizations(name, kind)")
      .eq("profile_id", userId)
      .order("started_on", { ascending: false }),

    supabase
      .from("profile_skills")
      .select("skills, interests")
      .eq("profile_id", userId)
      .maybeSingle(),

    supabase
      .from("posts")
      .select("body, created_at, post_vattams(vattams(name, slug))")
      .eq("author_id", userId)
      .order("created_at", { ascending: false }),

    supabase
      .from("comments")
      .select("body, created_at, post_id")
      .eq("author_id", userId)
      .order("created_at", { ascending: false }),

    supabase
      .from("reactions")
      .select("kind, created_at, post_id")
      .eq("profile_id", userId)
      .order("created_at", { ascending: false }),

    supabase
      .from("connection_requests")
      .select("created_at, requester:profiles!connection_requests_requester_id_fkey(display_name), addressee:profiles!connection_requests_addressee_id_fkey(display_name), requester_id, addressee_id")
      .eq("status", "accepted")
      .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`),

    supabase
      .from("follows")
      .select("created_at, followee:profiles!follows_followee_id_fkey(display_name)")
      .eq("follower_id", userId)
      .order("created_at", { ascending: false }),

    supabase
      .from("follows")
      .select("created_at, follower:profiles!follows_follower_id_fkey(display_name)")
      .eq("followee_id", userId)
      .order("created_at", { ascending: false }),

    supabase
      .from("vattam_members")
      .select("can_help_with, want_to_learn, availability, here_to_learn, joined_at, vattams(name, slug)")
      .eq("profile_id", userId)
      .order("joined_at", { ascending: false }),

    supabase
      .from("messages")
      .select("body, created_at, conversation_id")
      .eq("sender_id", userId)
      .order("created_at", { ascending: false }),
  ]);

  const exportData = {
    exported_at: new Date().toISOString(),
    account: {
      email: session.user.email,
      // `member_since` comes from the profile row, which has created_at.
      // (authjs_users has no created_at column — an earlier select of it here
      // silently failed and always yielded null.)
      member_since: profile?.created_at ?? null,
    },
    profile: profile ?? {},
    affiliations: (affiliations ?? []).map((a) => ({
      organization: (a.organizations as unknown as { name: string; kind: string } | null)?.name,
      kind: (a.organizations as unknown as { name: string; kind: string } | null)?.kind,
      role: a.role,
      started_on: a.started_on,
      ended_on: a.ended_on,
      added_at: a.created_at,
    })),
    skills_and_interests: {
      skills: skills?.skills ?? [],
      interests: skills?.interests ?? [],
    },
    vattam_memberships: (vattamMemberships ?? []).map((m) => ({
      vattam: (m.vattams as unknown as { name: string; slug: string } | null)?.name,
      can_help_with: m.can_help_with,
      want_to_learn: m.want_to_learn,
      availability: m.availability,
      here_to_learn: m.here_to_learn,
      joined_at: m.joined_at,
    })),
    posts: (posts ?? []).map((p) => ({
      body: p.body,
      vattam_tags: ((p.post_vattams as unknown as { vattams: { name: string } | null }[]) ?? [])
        .map((pv) => pv.vattams?.name)
        .filter(Boolean),
      created_at: p.created_at,
    })),
    comments: (comments ?? []).map((c) => ({
      body: c.body,
      post_id: c.post_id,
      created_at: c.created_at,
    })),
    reactions_given: (reactions ?? []).map((r) => ({
      kind: r.kind,
      post_id: r.post_id,
      reacted_at: r.created_at,
    })),
    connections: (connections ?? []).map((c) => {
      const isRequester = c.requester_id === userId;
      const other = isRequester
        ? (c.addressee as unknown as { display_name: string | null } | null)
        : (c.requester as unknown as { display_name: string | null } | null);
      return { name: other?.display_name ?? "Unknown", connected_since: c.created_at };
    }),
    following: (following ?? []).map((f) => ({
      name: (f.followee as unknown as { display_name: string | null } | null)?.display_name ?? "Unknown",
      followed_since: f.created_at,
    })),
    followers: (followers ?? []).map((f) => ({
      name: (f.follower as unknown as { display_name: string | null } | null)?.display_name ?? "Unknown",
      followed_since: f.created_at,
    })),
    messages_sent: (messagesSent ?? []).map((m) => ({
      body: m.body,
      conversation_id: m.conversation_id,
      sent_at: m.created_at,
    })),
  };

  const filename = `kaenmai-data-export-${new Date().toISOString().slice(0, 10)}.json`;
  return { data: JSON.stringify(exportData, null, 2), filename };
}
