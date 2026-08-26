import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";

export const metadata: Metadata = {
  title: "About — Kaenmai",
  description:
    "Why Kaenmai is built around meaningful connections, not connection counts. Follow broadly. Connect meaningfully.",
};

export default function AboutPage() {
  return (
    <div style={{ minHeight: "100vh", background: "var(--surface)" }}>
      {/* Minimal top bar for public page */}
      <header style={{
        background: "var(--navy)", borderBottom: "1px solid var(--navy-border)",
        padding: "0 1.5rem", height: "60px", display: "flex", alignItems: "center",
        justifyContent: "space-between",
      }}>
        <Link href="/" style={{ display: "flex", alignItems: "center", gap: "0.55rem", textDecoration: "none" }}>
          <Image src="/logo-white.png" alt="" width={50} height={50} />
          <span style={{ fontFamily: "'DM Sans', sans-serif", fontWeight: 700, color: "#fff", fontSize: "1.05rem", letterSpacing: "-0.02em" }}>
            Kaenmai
          </span>
        </Link>
        <Link href="/login" style={{
          display: "inline-flex", alignItems: "center", height: "34px", padding: "0 1rem",
          borderRadius: "999px", background: "var(--teal)", color: "#fff",
          fontSize: "0.82rem", fontWeight: 600, textDecoration: "none",
        }}>
          Sign in
        </Link>
      </header>

      <div className="k-page">
        <Link href="/" className="k-back" style={{ marginBottom: "1.5rem", display: "inline-flex" }}>
          ← Kaenmai
        </Link>

        <div style={{ marginBottom: "2rem" }}>
          <h1 className="k-page-title">About Kaenmai</h1>
          <p style={{ marginTop: "0.5rem", fontSize: "1.05rem", color: "var(--text-secondary)", fontWeight: 400 }}>
            Meaningful connections, not connection counts.
          </p>
        </div>

        <div className="k-card k-prose">
          <p>Kaenmai is built around a simple idea:</p>
          <blockquote>
            A meaningful connection is worth more than a thousand nominal ones.
          </blockquote>
          <p>
            The internet has made it incredibly easy to connect with people. We
            can follow thousands of people, collect hundreds of contacts, and
            continuously expand our networks.
          </p>
          <p>But knowing of someone is not the same as knowing them.</p>
          <p>
            And having the ability to connect with someone does not necessarily
            mean that we have the time, attention, or relationship needed to make
            that connection meaningful.
          </p>
          <p>Kaenmai is an attempt to design around that reality.</p>

          <h2>Connection is different from following</h2>
          <p>
            Kaenmai deliberately separates two things that are often treated as
            the same on social platforms.
          </p>
          <p><strong>Following</strong> means:</p>
          <blockquote>I want to discover what this person has to share.</blockquote>
          <p><strong>Connecting</strong> means:</p>
          <blockquote>I want this person to be part of my network.</blockquote>
          <p>
            You can follow people because you value their ideas, experiences,
            work, or perspective without claiming that you have a meaningful
            relationship with them.
          </p>
          <p>A Connection is more intentional. It represents a reciprocal relationship between two people.</p>

          <h2>Why 150 connections?</h2>
          <p>
            Kaenmai currently limits each member to <strong>150 Connections</strong>.
          </p>
          <p>
            This number is inspired in part by research associated with British
            anthropologist and evolutionary psychologist{" "}
            <strong>Robin Dunbar</strong>, whose work proposed that humans face
            cognitive and social constraints in maintaining stable relationships.
          </p>
          <p>
            The commonly referenced figure of approximately 150 is often called{" "}
            <strong>Dunbar&rsquo;s number</strong>.
          </p>
          <p>
            Kaenmai does not treat 150 as a universal scientific law or claim that
            a person can have only 150 relationships.
          </p>
          <p>
            Instead, we use 150 as a{" "}
            <strong>deliberate constraint and a starting hypothesis</strong>.
          </p>
          <blockquote>
            When connections are unlimited, it becomes easy to treat relationships
            as numbers. When connections are limited, we may think more carefully
            about whom we choose to connect with and place greater value on the
            relationships we maintain.
          </blockquote>
          <p>
            The limit is therefore less about restricting people and more about
            protecting something scarce: <strong>our attention.</strong>
          </p>

          <h2>Why can I follow up to 1,000 people?</h2>
          <p>Because meaningful relationships and discovery are not the same thing.</p>
          <p>
            You may want to discover the ideas of hundreds of people. You may want
            to learn from people you have never met, keep up with people whose work
            interests you, or simply explore perspectives beyond your immediate network.
          </p>
          <p>Kaenmai should allow that. For this reason, the current limit is:</p>
          <p>
            <strong>150 Connections</strong> and <strong>1,000 Following</strong>.
          </p>
          <p>
            You can <strong>discover broadly</strong> without pretending that every
            person you follow is a meaningful relationship.
          </p>

          <h2>Quality over quantity</h2>
          <p>
            Kaenmai does not measure the value of your network simply by how many
            people are in it.
          </p>
          <blockquote>
            Not &ldquo;How many people am I connected to?&rdquo; but &ldquo;Who are
            the people I genuinely want in my network?&rdquo;
          </blockquote>
          <p>That is the behaviour we hope the design encourages.</p>

          <h2>A different kind of social network</h2>
          <p>
            Kaenmai is not intended to be a race for followers, connections, or visibility.
          </p>
          <p>
            It is a place to discover people, remember relationships, reconnect
            with shared communities, and build a network that has meaning to you.
          </p>
          <p>Your network should not simply be a collection of names.</p>
          <p>
            <strong>It should represent people who matter to your journey.</strong>
          </p>

          <h2>Safety and trust</h2>
          <p>
            A network only works if people feel safe in it. Kaenmai provides tools
            to protect your experience:
          </p>
          <ul className="ml-5 list-disc [&>li]:mt-1">
            <li><strong>Block</strong> — remove someone from your world entirely. They disappear from your feed, Vattams, and discovery, and cannot message you.</li>
            <li><strong>Report</strong> — flag content or a user for review. Every report is stored and acted on.</li>
            <li><strong>18+ only</strong> — Kaenmai is for adults. We verify age at sign-up.</li>
            <li><strong>Your data, your choice</strong> — download everything or delete your account at any time from your profile settings.</li>
          </ul>

          <h2>An evolving experiment</h2>
          <p>Kaenmai is still early.</p>
          <p>
            The number 150 is therefore not the end of the conversation. It is the
            beginning of an experiment.
          </p>
          <blockquote>Follow broadly. Connect meaningfully.</blockquote>
          <p>That is the idea behind Kaenmai.</p>
        </div>
      </div>
    </div>
  );
}
