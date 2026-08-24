import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { searchOrgs, searchPeople, searchPosts, searchVattams } from "@/features/search/queries";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ people: [], posts: [], orgs: [], vattams: [] }, { status: 401 });
  const q = new URL(request.url).searchParams.get("q") ?? "";
  if (q.trim().length < 2) return NextResponse.json({ people: [], posts: [], orgs: [], vattams: [] });
  const userId = session.user.id;
  const [people, posts, orgs, vattams] = await Promise.all([
    searchPeople(userId, q),
    searchPosts(userId, q),
    searchOrgs(userId, q),
    searchVattams(q),
  ]);
  return NextResponse.json({
    people: people.slice(0, 2),
    posts: posts.slice(0, 2),
    orgs: orgs.slice(0, 2),
    vattams: vattams.slice(0, 2),
  });
}
