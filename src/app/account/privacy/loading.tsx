import { Navbar } from "@/components/navbar";
import { BottomNav } from "@/components/bottom-nav";

export default function PrivacyLoading() {
  return (
    <>
      <Navbar active="profile" />
      <div className="k-page">
        <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "2rem" }}>
          <div style={{ height: "38px", width: "38px", background: "var(--card-bg)", borderRadius: "50%" }} />
          <div style={{ flex: 1 }}>
            <div style={{ height: "24px", background: "var(--card-bg)", borderRadius: "4px", marginBottom: "0.5rem" }} />
          </div>
        </div>
        <div className="k-card" style={{ minHeight: "400px", background: "var(--card-bg)" }} />
      </div>
      <BottomNav active="profile" />
    </>
  );
}
/*
import { PageSkeleton } from "@/components/page-skeleton-lite";
import { Navbar } from "@/components/navbar";
import { BottomNav } from "@/components/bottom-nav";

export default function Loading() {
  return (
    <>
      <Navbar active="profile" />
      <PageSkeleton />
      <BottomNav active="profile" />
    </>
  );
}*/
