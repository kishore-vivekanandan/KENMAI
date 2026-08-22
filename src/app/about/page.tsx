import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About — Kaenmai",
  description:
    "Why Kaenmai is built around meaningful connections, not connection counts. Follow broadly. Connect meaningfully.",
};

export default function AboutPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-16 font-sans">
      <div className="flex flex-col gap-3">
        <Link
          href="/"
          className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
        >
          ← Kaenmai
        </Link>
        <h1 className="text-3xl font-semibold tracking-tight">About Kaenmai</h1>
        <p className="text-xl text-zinc-600 dark:text-zinc-400">
          Meaningful connections, not connection counts.
        </p>
      </div>

      <div className="flex flex-col gap-4 leading-7 text-zinc-700 dark:text-zinc-300 [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-black dark:[&_h2]:text-zinc-100 [&_blockquote]:border-l-2 [&_blockquote]:border-black/15 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-zinc-600 dark:[&_blockquote]:border-white/20 dark:[&_blockquote]:text-zinc-400">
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
        <p>
          <strong>Following</strong> means:
        </p>
        <blockquote>I want to discover what this person has to share.</blockquote>
        <p>
          <strong>Connecting</strong> means:
        </p>
        <blockquote>I want this person to be part of my network.</blockquote>
        <p>
          You can follow people because you value their ideas, experiences,
          work, or perspective without claiming that you have a meaningful
          relationship with them.
        </p>
        <p>A Connection is more intentional.</p>
        <p>It represents a reciprocal relationship between two people.</p>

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
          <strong>deliberate product constraint and a starting hypothesis</strong>.
        </p>
        <p>Our hypothesis is simple:</p>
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
          interests you, or simply explore perspectives beyond your immediate
          network.
        </p>
        <p>Kaenmai should allow that.</p>
        <p>For this reason, the current limit is:</p>
        <p>
          <strong>150 Connections</strong> and <strong>1,000 Following</strong>.
        </p>
        <p>The distinction is intentional.</p>
        <p>
          You can <strong>discover broadly</strong> without pretending that every
          person you follow is a meaningful relationship.
        </p>

        <h2>Quality over quantity</h2>
        <p>
          Kaenmai does not measure the value of your network simply by how many
          people are in it.
        </p>
        <p>
          A network of 1,000 people does not necessarily mean you have 1,000
          relationships.
        </p>
        <p>
          And a person with 50 Connections may have a stronger, more useful, and
          more meaningful network than someone with 5,000 nominal contacts.
        </p>
        <p>We want Kaenmai to encourage people to ask a different question:</p>
        <blockquote>
          Not &ldquo;How many people am I connected to?&rdquo; but &ldquo;Who are
          the people I genuinely want in my network?&rdquo;
        </blockquote>
        <p>That is the behaviour we hope the product design encourages.</p>

        <h2>A different kind of social network</h2>
        <p>
          Kaenmai is not intended to be a race for followers, connections, or
          visibility.
        </p>
        <p>
          It is a place to discover people, remember relationships, reconnect
          with shared communities, and build a network that has meaning to you.
        </p>
        <p>Your network should not simply be a collection of names.</p>
        <p>
          <strong>It should represent people who matter to your journey.</strong>
        </p>

        <h2>An evolving experiment</h2>
        <p>Kaenmai is still early.</p>
        <p>
          The number 150 is therefore not the end of the conversation. It is the
          beginning of an experiment.
        </p>
        <p>
          We want to learn whether deliberately limiting Connections encourages
          people to be more thoughtful about whom they connect with, engage more
          meaningfully with their network, and place greater value on the
          relationships they maintain.
        </p>
        <p>
          As Kaenmai grows, we will continue to learn, measure, and refine the
          experience.
        </p>
        <p>The principle, however, remains simple:</p>
        <blockquote>Follow broadly. Connect meaningfully.</blockquote>
        <p>That is the idea behind Kaenmai.</p>
      </div>
    </main>
  );
}
