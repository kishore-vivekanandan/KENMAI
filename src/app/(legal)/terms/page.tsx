import type { Metadata } from "next";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = {
  title: "Terms of Service — Kaenmai",
  description: "The terms governing your use of Kaenmai.",
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" lastUpdated="28 August 2026">
      <p>Welcome to Kaenmai.</p>
      <p>
        These Terms of Service (&ldquo;Terms&rdquo;) govern your use of Kaenmai. By signing
        in to or using Kaenmai, you agree to these Terms. Please read them carefully.
      </p>
      <p>
        Kaenmai is a non-commercial, invite-only Alpha MVP made available to limited test users, currently a personal-learning development project.
        Features, limits, and aspects of the service may change as Kaenmai evolves.
      </p>

      <h2>1. Eligibility</h2>
      <p>
        You must be <strong>18 years of age or older</strong> to use Kaenmai. By creating
        an account and confirming the age requirement at sign-up, you declare that you are
        18 or older. Accounts found to belong to users under 18 will be terminated without notice.
      </p>
      <p>
        You must also have the legal capacity to enter into a binding agreement in your
        jurisdiction.
      </p>

      <h2>2. Your account</h2>
      <p>
        To use Kaenmai you must sign in with a valid Google or LinkedIn account, or with
        an email address and password, and provide accurate information about yourself
        and your affiliations.
      </p>
      <p>You are responsible for:</p>
      <ul className="ml-5 list-disc [&>li]:mt-1">
        <li>the accuracy of the information you provide;</li>
        <li>the content you choose to post, comment, or share;</li>
        <li>maintaining the security of your account; and</li>
        <li>your interactions with other members.</li>
      </ul>

      <h2>3. Acceptable use</h2>
      <p>
        Kaenmai is intended to facilitate genuine, respectful connections. You must not
        use Kaenmai to:
      </p>
      <ul className="ml-5 list-disc [&>li]:mt-1">
        <li>harass, threaten, intimidate, or bully another person;</li>
        <li>impersonate another person or misrepresent your identity or affiliations;</li>
        <li>post or share unlawful, abusive, hateful, or harmful content;</li>
        <li>distribute spam, misinformation, or unsolicited commercial content;</li>
        <li>attempt to gain unauthorised access to another member&rsquo;s account or our systems;</li>
        <li>interfere with the normal operation of the service; or</li>
        <li>use the service for any commercial purpose without our prior written consent.</li>
      </ul>
      <p>
        We may restrict, suspend, or terminate access where you breach these Terms or
        where reasonably necessary to protect members or the service.
      </p>
      <p>
        <strong>No professional advice.</strong> Content shared on Kaenmai — including in
        topic circles such as <strong>Finance</strong> and <strong>Fitness</strong> — is
        peer discussion between members. It is not, and must not be relied upon as,
        professional financial, investment, legal, medical, or other regulated advice.
        Nothing posted by a member constitutes a recommendation, solicitation, or offer.
        Consult a qualified professional before acting on anything you read here.
      </p>

      <h2>4. Content</h2>
      <p>
        You retain ownership of the content you create on Kaenmai — posts, comments,
        profile information, and affiliations.
      </p>
      <p>
        By posting content you grant Kaenmai a non-exclusive, worldwide, royalty-free
        licence to store, process, and display that content as necessary to operate the
        service. This licence ends when you delete the content or your account.
      </p>
      <p>
        You are responsible for ensuring that your content does not violate applicable
        law or the rights of others.
      </p>

      <h2>5. Connections and following</h2>
      <p>
        Kaenmai deliberately separates <strong>Connections</strong> (reciprocal, mutual
        relationships, capped at <strong>150</strong>) from <strong>Following</strong>
        (one-way discovery, capped at <strong>1,000</strong>). These limits are deliberate
        design choices to encourage meaningful relationships over nominal contact counts.
        Kaenmai may adjust these limits as the experiment evolves.
      </p>

      <h2>6. Safety tools</h2>
      <p>
        Kaenmai provides tools to help you manage your experience:
      </p>
      <ul className="ml-5 list-disc [&>li]:mt-1">
        <li>
          <strong>Block</strong> — you may block another member at any time. Blocked members
          are removed from your discovery feed, cannot message you, and cannot see your
          profile content. You can view and manage your blocked list in Profile → Privacy &amp; data.
        </li>
        <li>
          <strong>Report</strong> — you may report a post, comment, or user that you believe
          violates these Terms. Reports are reviewed by Kaenmai. We will take appropriate
          action where guidelines are found to be violated, but we do not guarantee a
          specific outcome or response time for every report.
        </li>
      </ul>

      <h2>7. Account deletion and data</h2>
      <p>
        You may delete your account at any time from Profile → Privacy &amp; data →
        Delete account. Your account will be marked for permanent deletion and your
        profile will be immediately invisible to other members. Permanent deletion
        completes after a <strong>30-day grace period</strong>, during which you can
        cancel the deletion.
      </p>
      <p>
        You may download a copy of your personal data at any time from Profile →
        Privacy &amp; data → Download my data. For full details on data handling,
        see our <a href="/privacy">Privacy Policy</a>.
      </p>

      <h2>8. Availability and changes</h2>
      <p>
        Kaenmai is provided on an <strong>&ldquo;as is&rdquo;</strong> and{" "}
        <strong>&ldquo;as available&rdquo;</strong> basis. We do not guarantee that
        the service will always be available, uninterrupted, or error-free. Features
        may be added, changed, or removed. We may update these Terms from time to time;
        continued use after an update constitutes acceptance of the revised Terms.
      </p>

      <h2>9. Limitation of liability</h2>
      <p>
        To the extent permitted by applicable law, Kaenmai is not liable for any
        indirect, incidental, or consequential damages arising from your use of the
        service. Our total liability to you for any claim shall not exceed the amount
        you paid us in the 12 months preceding the claim (which, for the current free
        service, is zero).
      </p>

      <h2>10. Applicable law</h2>
      <p>
        These Terms are subject to applicable law. Nothing in these Terms affects
        your statutory rights as a consumer under the law of your country of residence.
      </p>

      <h2>11. Contact</h2>
      <p>
        If you have questions about these Terms or Kaenmai, please contact us at{" "}
        <a href="mailto:kaenmai.admin@gmail.com">kaenmai.admin@gmail.com</a>.
      </p>
    </LegalPage>
  );
}
