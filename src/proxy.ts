import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Auth checking is handled at the page level via auth() in each server component.
// The middleware just handles static asset passthrough.
// We cannot use Prisma/pg in Edge Runtime (middleware).
export async function proxy(request: NextRequest) {
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon|logo|apple-icon|public|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
