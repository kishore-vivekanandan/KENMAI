import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";

/**
 * Logout confirmation page that signs out the current session
 * This page redirects to login after signing out
 */
export default async function LogoutAllPage() {
  const session = await auth();
  
  if (!session) {
    redirect("/login");
  }

  // We cannot call signOut() (which modifies cookies) directly inside a Page component.
  // Page components are rendered on the server and cannot set cookies.
  // Instead, we redirect to a Route Handler or a Server Action that handles the sign-out.
  
  // Since we want to sign out and redirect to login, we can use the built-in
  // Auth.js sign-out route handler if available, or simply redirect to /login
  // if we've already revoked the sessions.
  
  // However, the cleanest way to handle a "confirmed logout" redirect is to 
  // use a dedicated sign-out route.
  
  redirect("/api/auth/signout");
}
