import type { Metadata } from "next";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy — Kaenmai",
  description: "How Kaenmai collects, uses, and protects your data.",
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" lastUpdated="3 September 2026">
      <p>
        Kaenmai (&ldquo;we&rdquo;, &ldquo;us&rdquo;) is a non-commercial, invite-only Alpha MVP for connecting with people
        from your affiliated organisations — companies, universities, teams, and communities.
        This policy explains what personal data we collect, how we use it, and your rights
        under the General Data Protection Regulation (GDPR) and UK GDPR.
      </p>
      <p>
        Kaenmai is currently a non-commercial, invite-only Alpha MVP made available to limited test users, currently under active development.
        You can reach out to the admin at{" "}
        <a href="mailto:kaenmai.admin@gmail.com">kaenmai.admin@gmail.com</a>.
      </p>

      <h2>1. Data we collect and why</h2>
      <p>We collect the following categories of personal data:</p>
      <ul className="ml-5 list-disc [&>li]:mt-1">
        <li>
          <strong>Account data</strong> — your name, email address, and profile photo,
          provided either directly or via Google or LinkedIn OAuth. Used to create and
          identify your account.
        </li>
        <li>
          <strong>Profile data</strong> — your headline, location, bio, avatar, skills,
          and interests. Used to display your profile to other members.
        </li>
        <li>
          <strong>Affiliation data</strong> — the organisations you have belonged to and
          when. This is the core primitive of Kaenmai — it powers discovery of people
          who share your past.
        </li>
        <li>
          <strong>Age confirmation</strong> — when you confirm you are 18 or older at sign-up,
          we record the timestamp of that confirmation. We do not collect or store your date of birth.
        </li>
        <li>
          <strong>Activity status</strong> — we record when you were last active so other
          members can see an approximate status (online or recently active). We store only
          the most recent timestamp, not a history. You can turn this off at any time in
          Profile → Privacy &amp; data, which also hides other members&rsquo; status from you.
        </li>
        <li>
          <strong>Content</strong> — posts, comments, reactions, and direct messages
          you create on the service.
        </li>
        <li>
          <strong>Connection and follow data</strong> — the people you choose to connect
          with or follow.
        </li>
        <li>
          <strong>Vattam membership data</strong> — the interest circles you join and
          what you share about yourself within them (availability, what you can help with,
          what you want to learn).
        </li>
        <li>
          <strong>Usage data</strong> — standard server logs (IP address, browser, pages
          visited) necessary to operate and secure the service.
        </li>
      </ul>

      <h2>2. Legal basis for processing (GDPR)</h2>
      <ul className="ml-5 list-disc [&>li]:mt-1">
        <li>
          <strong>Contract performance</strong> — processing your account, profile, and
          content data to provide the service you signed up for (Art. 6(1)(b) GDPR).
        </li>
        <li>
          <strong>Legitimate interests</strong> — operating and improving the service,
          detecting abuse, and keeping the service secure (Art. 6(1)(f) GDPR).
        </li>
        <li>
          <strong>Legal obligation</strong> — retaining certain records where required
          by applicable law.
        </li>
      </ul>

      <h2>3. Where your data is stored</h2>
      <p>
        Your data is stored on servers located in the{" "}
        <strong>European Union (Frankfurt, Germany)</strong>. The application is
        served via a global content delivery network. All data transmission is
        encrypted in transit (HTTPS).
      </p>
      <p>
        We use the following third-party sub-processors, each bound by appropriate
        data processing agreements:
      </p>
      <ul className="ml-5 list-disc [&>li]:mt-1">
        <li><strong>Supabase Inc.</strong> — database and file storage (EU region)</li>
        <li><strong>Vercel Inc.</strong> — application hosting and content delivery</li>
        <li><strong>Google LLC</strong> — sign-in (OAuth) and transactional email delivery</li>
        <li><strong>LinkedIn Ireland Unlimited Company</strong> — sign-in (OAuth)</li>
      </ul>

      <h2>4. How long we keep your data</h2>
      <ul className="ml-5 list-disc [&>li]:mt-1">
        <li>
          <strong>Active accounts</strong> — data is kept for as long as your account is active.
        </li>
        <li>
          <strong>Deletion requests</strong> — when you request account deletion, your account
          is marked for deletion immediately and permanently deleted after a{" "}
          <strong>30-day grace period</strong>. During this period your profile is invisible to
          other members and you can cancel the deletion at any time.
        </li>
        <li>
          <strong>Server logs</strong> — retained for up to 90 days for security purposes.
        </li>
      </ul>

      <h2>5. Your rights</h2>
      <p>Under GDPR you have the right to:</p>
      <ul className="ml-5 list-disc [&>li]:mt-1">
        <li>
          <strong>Access</strong> — request a copy of the personal data we hold about you.
          You can download your data at any time from your Profile page (Privacy &amp; data →
          Download my data).
        </li>
        <li>
          <strong>Portability</strong> — receive your data in a structured, machine-readable
          format (JSON). Available via the data export feature in your profile.
        </li>
        <li>
          <strong>Rectification</strong> — correct inaccurate data via your profile settings.
        </li>
        <li>
          <strong>Erasure</strong> — delete your account and all associated data via Profile →
          Privacy &amp; data → Delete account. Permanent deletion completes after 30 days.
        </li>
        <li>
          <strong>Objection</strong> — object to processing based on legitimate interests.
          Contact us at the address below.
        </li>
        <li>
          <strong>Restriction</strong> — request that we restrict processing of your data
          in certain circumstances.
        </li>
        <li>
          <strong>Lodge a complaint</strong> — you have the right to lodge a complaint with
          your national supervisory authority (e.g. the ICO in the UK, or the relevant DPA
          in your EU member state).
        </li>
      </ul>

      <h2>6. Safety features</h2>
      <p>
        Kaenmai provides in-app tools to help you manage your experience:
      </p>
      <ul className="ml-5 list-disc [&>li]:mt-1">
        <li>
          <strong>Block</strong> — blocking a user removes them from your discovery feed,
          hides their content, and prevents messaging in either direction.
        </li>
        <li>
          <strong>Report</strong> — you can report posts, comments, and users for review.
          Reports are reviewed by Kaenmai and appropriate action is taken where guidelines
          are violated.
        </li>
      </ul>

      <h2>7. Age restriction</h2>
      <p>
        Kaenmai is for people aged <strong>18 and over</strong>. At sign-up you confirm
        this with a checkbox declaration. We do not collect or store your date of birth.
        We do not knowingly collect data from anyone under 18. If you believe a person
        under 18 has registered, please contact us immediately.
      </p>

      <h2>8. Cookies and tracking</h2>
      <p>
        Kaenmai uses only functional session cookies necessary to keep you signed in.
        We do not use tracking cookies, advertising cookies, or third-party analytics
        at this time. No consent banner is required.
      </p>

      <h2>9. Security</h2>
      <p>
        We take reasonable technical and organisational measures to protect your personal
        data, including row-level database security policies, HTTPS-only transmission, and
        server-side-only access to your data (no direct browser-to-database calls).
        In the event of a data breach that is likely to result in risk to your rights, we
        will notify the relevant supervisory authority within 72 hours and affected members
        without undue delay.
      </p>

      <h2>10. Changes to this policy</h2>
      <p>
        We may update this policy as Kaenmai evolves. The date at the top of this page
        reflects when it was last updated. Continued use of Kaenmai after an update
        constitutes acceptance of the revised policy.
      </p>

      <h2>11. Contact</h2>
      <p>
        For any questions about this policy, data requests, or to exercise your rights,
        contact us at{" "}
        <a href="mailto:kaenmai.admin@gmail.com">kaenmai.admin@gmail.com</a>.
      </p>
    </LegalPage>
  );
}
