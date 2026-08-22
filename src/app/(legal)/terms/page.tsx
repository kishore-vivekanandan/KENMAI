import type { Metadata } from "next";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = {
  title: "Terms of Service — Kaenmai",
  description: "The terms governing your use of Kaenmai.",
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" lastUpdated="21 August 2026">
      <p>
        These terms govern your use of Kaenmai. By signing in and using the
        service, you agree to them. Kaenmai is an early-stage product offered
        as-is while we develop and validate it.
      </p>

      <h2>Using Kaenmai</h2>
      <p>
        You must sign in with a valid Google account and provide accurate
        information about yourself and your affiliations. You are responsible
        for the content you post and for keeping your account secure. Do not
        use Kaenmai to harass others, impersonate people, or post unlawful
        content.
      </p>

      <h2>Your content</h2>
      <p>
        You retain ownership of the profile information and content you add.
        You grant us permission to store and display it as needed to operate
        the service (for example, showing your profile to people you share a
        past affiliation with).
      </p>

      <h2>Availability</h2>
      <p>
        The service is provided without warranties and may change or be
        unavailable at times, particularly during this early phase. We may
        update these terms as the product evolves; continued use after a change
        means you accept the updated terms.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about these terms? Email{" "}
        <a href="mailto:kishore.elibrary@gmail.com">
          kishore.elibrary@gmail.com
        </a>
        .
      </p>
    </LegalPage>
  );
}
