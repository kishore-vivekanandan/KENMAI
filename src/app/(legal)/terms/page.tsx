import type { Metadata } from "next";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = {
  title: "Terms of Service — Kaenmai",
  description: "The terms governing your use of Kaenmai.",
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" lastUpdated="22 August 2026">
      <p>Welcome to Kaenmai.</p>
      <p>
        These Terms of Service govern your use of Kaenmai. By signing in to or
        using Kaenmai, you agree to these terms.
      </p>
      <p>
        Kaenmai is an early-stage non-commercial community experiment. It is being developed and validated
        over time, and some features, limits, and aspects of the service may
        change as Kaenmai evolves.
      </p>

      <h2>1. Using Kaenmai</h2>
      <p>
        To use Kaenmai, you must sign in with a valid Google account and provide
        accurate information about yourself and, where applicable, your past or
        present affiliations.
      </p>
      <p>You are responsible for:</p>
      <ul className="ml-5 list-disc [&>li]:mt-1">
        <li>the accuracy of the information you provide;</li>
        <li>the content you choose to post or share;</li>
        <li>maintaining the security of your account; and</li>
        <li>your interactions with other members.</li>
      </ul>
      <p>
        You must not use Kaenmai to harass, threaten, impersonate, deceive, or
        otherwise harm other people, or to post or share unlawful content.
      </p>

      <h2>2. Connections and Following</h2>
      <p>
        Kaenmai intentionally distinguishes between <strong>Connections</strong>{" "}
        and <strong>Following</strong>.
      </p>
      <p>
        A <strong>Connection</strong> represents a reciprocal relationship
        between two members. Because Kaenmai is designed to encourage meaningful
        relationships rather than the accumulation of nominal contacts, each
        member may have up to <strong>150 Connections</strong>.
      </p>
      <p>
        <strong>Following</strong> is different. You may follow people whose
        experiences, perspectives, or content you want to discover without
        establishing a reciprocal Connection with them. Each member may follow
        up to <strong>1,000 people</strong>.
      </p>
      <p>
        These limits are deliberate design choices reflecting Kaenmai&rsquo;s
        focus on <strong>quality over quantity</strong>. They are not intended to
        represent a fixed scientific limit on the number of relationships a
        person can have.
      </p>
      <p>
        Kaenmai may adjust these limits as the experiment develops and as we learn
        from how people use the service.
      </p>

      <h2>3. Your Content</h2>
      <p>
        You retain ownership of the profile information and other content you
        create and provide to Kaenmai.
      </p>
      <p>
        You grant Kaenmai permission to store, process, and display that content
        as reasonably necessary to operate and provide the service.
      </p>
      <p>
        This may include displaying your profile and relevant information to
        other members in accordance with Kaenmai&rsquo;s features and privacy
        settings, including helping people discover members with whom they share
        a past affiliation.
      </p>
      <p>
        You are responsible for ensuring that the content you provide does not
        violate applicable law or the rights of others.
      </p>

      <h2>4. Respect for Other Members</h2>
      <p>
        Kaenmai is intended to facilitate genuine and respectful relationships.
      </p>
      <p>You must not use Kaenmai to:</p>
      <ul className="ml-5 list-disc [&>li]:mt-1">
        <li>harass, threaten, or intimidate another person;</li>
        <li>
          impersonate another person or misrepresent your identity or
          affiliations;
        </li>
        <li>deliberately provide misleading information about your affiliations;</li>
        <li>distribute unlawful, abusive, or harmful content;</li>
        <li>
          attempt to gain unauthorized access to another member&rsquo;s account
          or Kaenmai&rsquo;s systems; or
        </li>
        <li>interfere with the normal operation of the service.</li>
      </ul>
      <p>
        We may restrict or suspend access where reasonably necessary to protect
        members, the service, or the integrity of the Kaenmai community.
      </p>

      <h2>5. Availability and Changes</h2>
      <p>
        Kaenmai is currently an early-stage service and is provided on an{" "}
        <strong>&ldquo;as is&rdquo;</strong> and{" "}
        <strong>&ldquo;as available&rdquo;</strong> basis.
      </p>
      <p>
        Features may be added, changed, suspended, or removed. The service may
        occasionally be unavailable due to maintenance, technical issues, or
        other circumstances.
      </p>
      <p>
        We do not guarantee that Kaenmai will always be available, uninterrupted,
        or error-free.
      </p>
      <p>
        We may also update these Terms from time to time as Kaenmai evolves. The
        updated version will be made available through Kaenmai. Your continued
        use of the service after an update means that you accept the updated
        Terms.
      </p>

      <h2>6. Ending Your Use of Kaenmai</h2>
      <p>You may stop using Kaenmai at any time.</p>
      <p>
        We may suspend or terminate access to Kaenmai where necessary to address
        misuse, violations of these Terms, security concerns, or other
        circumstances affecting the service or its members.
      </p>

      <h2>7. Contact</h2>
      <p>
        If you have questions or feedback about these Terms or Kaenmai, please
        contact{" "}
        <a href="mailto:kishore.elibrary@gmail.com">
          kishore.elibrary@gmail.com
        </a>
        .
      </p>
    </LegalPage>
  );
}
