import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { searchOrgs, searchPeople, searchPosts } from "@/features/search/queries";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ people: [], posts: [], orgs: [] }, { status: 401 });
  const q = new URL(request.url).searchParams.get("q") ?? "";
  if (q.trim().length < 2) return NextResponse.json({ people: [], posts: [], orgs: [] });
  const userId = session.user.id;
  const [people, posts, orgs] = await Promise.all([
    searchPeople(userId, q),
    searchPosts(userId, q),
    searchOrgs(userId, q),
  ]);
  return NextResponse.json({ people: people.slice(0, 2), posts: posts.slice(0, 2), orgs: orgs.slice(0, 2) });
}
