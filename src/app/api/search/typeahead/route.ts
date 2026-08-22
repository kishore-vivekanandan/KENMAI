import { NextRequest, NextResponse } from "next/server";
import { searchOrgs, searchPeople, searchPosts } from "@/features/search/queries";

export async function GET(request: NextRequest) {
  const q = new URL(request.url).searchParams.get("q") ?? "";
  if (q.trim().length < 2) {
    return NextResponse.json({ people: [], posts: [], orgs: [] });
  }
  const [people, posts, orgs] = await Promise.all([
    searchPeople(q),
    searchPosts(q),
    searchOrgs(q),
  ]);
  return NextResponse.json({
    people: people.slice(0, 2),
    posts: posts.slice(0, 2),
    orgs: orgs.slice(0, 2),
  });
}
