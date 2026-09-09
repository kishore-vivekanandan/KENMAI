import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Navbar } from "@/components/navbar";
import { BottomNav } from "@/components/bottom-nav";

/**
 * Logout confirmation page that signs out the current session
 * This page redirects to login after signing out
 */
export default async function LogoutAllPage() {
  const session = await auth();
  
  if (!session) {
    redirect("/login");
  }

  // The user is being signed out of the current device.
  // Redirect to the Auth.js signout handler which clears cookies and database session.
  redirect("/api/auth/signout");
}
