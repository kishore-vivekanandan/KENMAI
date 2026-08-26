import { auth } from "@/auth";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Routes that deletion_pending users are allowed to visit
const DELETION_ALLOWED = [
  "/account-deletion-pending",
  "/api/auth",
  "/login",
  "/",
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Only check protected routes
  const isPublic = DELETION_ALLOWED.some((p) => pathname.startsWith(p));
  if (isPublic) return NextResponse.next();

  const session = await auth();
  if (!session?.user) return NextResponse.next(); // auth() will redirect to /login

  // Check deletion status — only for authenticated users on protected routes
  const supabase = createClient();
  const { data } = await supabase
    .from("profiles")
    .select("account_status")
    .eq("id", session.user.id)
    .single();

  if (data?.account_status === "deletion_pending") {
    return NextResponse.redirect(new URL("/account-deletion-pending", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/feed/:path*",
    "/profile/:path*",
    "/people/:path*",
    "/discovery/:path*",
    "/connections/:path*",
    "/messages/:path*",
    "/search/:path*",
  ],
};
