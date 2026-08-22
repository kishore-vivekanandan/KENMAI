import type { Metadata } from "next";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy — Kaenmai",
  description: "How Kaenmai collects, uses, and protects your data.",
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" lastUpdated="21 August 2026">
      <p>
        Kaenmai (&ldquo;we&rdquo;, &ldquo;us&rdquo;) is a platform for
        connecting with people from your affiliated organizations — companies,
        universities, teams, and communities. This policy explains what data we
        collect and how we use it. Kaenmai is currently an early-stage non-commercial
        experiment under active development.
      </p>

      <h2>Information we collect</h2>
      <p>
        When you sign in with Google, we receive your name, email address, and
        profile photo from your Google account. We do not receive your Google
        password. We also store the information you choose to add to Kaenmai:
        your profile details (headline, location, bio) and your affiliations
        (the organizations you have belonged to and when).
      </p>

      <h2>How we use it</h2>
      <p>
        We use your data to operate the service: to create and display your
        profile, and to identify people you share an affiliation with so we
        can suggest reconnections. We do not sell your personal data.
      </p>

      <h2>Where it is stored</h2>
      <p>
        Your data is stored using the database hosted in the European
        Union (Frankfurt), and the application is served via Vercel. Access to
        your data is governed by database-level security policies.
      </p>

      <h2>Your choices</h2>
      <p>
        You can edit or delete your profile and affiliations at any time.
        Deleting your account removes your profile and associated data. To
        request deletion or ask a question, contact us at the email below.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about this policy? Email{" "}
        <a href="mailto:kishore.elibrary@gmail.com">
          kishore.elibrary@gmail.com
        </a>
        .
      </p>
    </LegalPage>
  );
}
