import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";

/**
 * Logout confirmation page that signs out the current session
 * This page redirects to login after signing out
 */
export default async function LogoutAllPage() {
  const session = await auth();
  
  // Sign out current session
  await signOut({ redirectTo: "/login" });
  
  return null; // Will redirect
}
