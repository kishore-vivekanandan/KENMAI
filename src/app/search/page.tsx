import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { searchAll } from "@/features/search/queries";
import { PeopleResults } from "@/features/search/people-results";
import { PostResults } from "@/features/search/post-results";
import { OrgResults } from "@/features/search/org-results";
import { PeopleFilterBar } from "@/features/search/people-filter-bar";
import { Navbar } from "@/components/navbar";
import { ORGANIZATION_KINDS } from "@/lib/types/affiliations";
import { PEOPLE_SORT_OPTIONS } from "@/lib/types/search";
import type { PeopleSortOption } from "@/lib/types/search";
import type { OrganizationKind } from "@/lib/types/affiliations";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; sort?: string; type?: string; org?: string; section?: string }>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const sp = await searchParams;
  const q = sp.q?.trim() ?? "";
  const sort: PeopleSortOption = PEOPLE_SORT_OPTIONS.includes(sp.sort as PeopleSortOption)
    ? (sp.sort as PeopleSortOption)
    : "shared";
  const orgType: OrganizationKind | null = ORGANIZATION_KINDS.includes(sp.type as OrganizationKind)
    ? (sp.type as OrganizationKind)
    : null;
  const orgName = sp.org?.trim() || null;
  const section = sp.section ?? null; // "people" | "posts" | "orgs" | null

  const PREVIEW = 5;
  const FULL = 50;

  const results = await searchAll(q, sort, orgType, orgName);

  const peopleLimit = section === "people" ? FULL : PREVIEW;
  const postsLimit = section === "posts" ? FULL : PREVIEW;
  const orgsLimit = section === "orgs" ? FULL : PREVIEW;

  const enc = encodeURIComponent(q);
  const baseUrl = `/search?q=${enc}${sort !== "shared" ? `&sort=${sort}` : ""}${orgType ? `&type=${orgType}` : ""}${orgName ? `&org=${encodeURIComponent(orgName)}` : ""}`;

  return (
    <>
      <Navbar />
      <div className="k-page">
        {!q ? (
          <div className="k-empty" style={{ marginTop: "3rem" }}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--teal)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
            </svg>
            <p>Type something in the search bar above to find people, posts, and organizations from your Kaenmai.</p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "2.5rem" }}>
            <p style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
              Results for <strong style={{ color: "var(--text-primary)" }}>&ldquo;{q}&rdquo;</strong>
            </p>

            {/* People */}
            <section className="k-search-section">
              <div className="k-search-section-head">
                <h2 className="k-section-title">People</h2>
                {results.people.length > PREVIEW && section !== "people" && (
                  <a href={`${baseUrl}&section=people`} className="k-see-all">
                    See all {results.people.length} →
                  </a>
                )}
              </div>
              <PeopleFilterBar query={q} sort={sort} orgType={orgType} orgName={orgName} />
              <div style={{ marginTop: "1rem" }}>
                <PeopleResults people={results.people.slice(0, peopleLimit)} />
              </div>
            </section>

            {/* Posts */}
            <section className="k-search-section">
              <div className="k-search-section-head">
                <h2 className="k-section-title">Posts</h2>
                {results.posts.length > PREVIEW && section !== "posts" && (
                  <a href={`${baseUrl}&section=posts`} className="k-see-all">
                    See all {results.posts.length} →
                  </a>
                )}
              </div>
              <div style={{ marginTop: "0.85rem" }}>
                <PostResults posts={results.posts.slice(0, postsLimit)} currentUserId={user.id} />
              </div>
            </section>

            {/* Organizations */}
            <section className="k-search-section">
              <div className="k-search-section-head">
                <h2 className="k-section-title">Organizations</h2>
                {results.orgs.length > PREVIEW && section !== "orgs" && (
                  <a href={`${baseUrl}&section=orgs`} className="k-see-all">
                    See all {results.orgs.length} →
                  </a>
                )}
              </div>
              <div style={{ marginTop: "0.85rem" }}>
                <OrgResults orgs={results.orgs.slice(0, orgsLimit)} />
              </div>
            </section>
          </div>
        )}
      </div>
    </>
  );
}
