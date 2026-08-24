import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import Google from "next-auth/providers/google";
import LinkedIn from "next-auth/providers/linkedin";
import { createClient } from "@supabase/supabase-js";
import { isInvited } from "@/lib/invite";

function makePrisma() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
  const base = new PrismaClient({ adapter } as ConstructorParameters<typeof PrismaClient>[0]);

  // Hook into user creation to auto-create a profiles row in Supabase
  return base.$extends({
    query: {
      user: {
        async create({ args, query }) {
          const result = await query(args);
          if (result?.id) {
            try {
              const supabase = createClient(
                process.env.NEXT_PUBLIC_SUPABASE_URL!,
                process.env.SUPABASE_SERVICE_ROLE_KEY!
              );
              await supabase.from("profiles").upsert({
                id: result.id,
                display_name: result.name ?? null,
                avatar_url: result.image ?? null,
              }, { onConflict: "id", ignoreDuplicates: true });
            } catch {
              // Non-fatal — profile can be created on first page load
            }
          }
          return result;
        },
      },
    },
  });
}

const prisma = makePrisma();

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: PrismaAdapter(prisma as unknown as PrismaClient),
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID!,
      clientSecret: process.env.AUTH_GOOGLE_SECRET!,
      allowDangerousEmailAccountLinking: true,
    }),
    LinkedIn({
      clientId: process.env.AUTH_LINKEDIN_ID!,
      clientSecret: process.env.AUTH_LINKEDIN_SECRET!,
      allowDangerousEmailAccountLinking: true,
    }),
  ],
  callbacks: {
    async signIn({ user }) {
      if (!isInvited(user.email)) return false;
      return true;
    },
    async session({ session, user }) {
      console.log("[auth:session] called — session.user.email:", session?.user?.email, "| adapter user:", user?.id, user?.email);
      if (session.user && user) {
        session.user.id = user.id;
        console.log("[auth:session] set session.user.id =", user.id, "for", user.email);
      } else {
        console.log("[auth:session] WARNING: session.user or user is falsy — session.user:", !!session?.user, "user:", !!user);
      }

        // Ensure profile exists — safety net for users whose profile
        // row was not created by the createUser hook
        if (user.id) {
          try {
            const supabase = createClient(
              process.env.NEXT_PUBLIC_SUPABASE_URL!,
              process.env.SUPABASE_SERVICE_ROLE_KEY!
            );
            await supabase.from("profiles").upsert(
              { id: user.id, display_name: user.name ?? null, avatar_url: user.image ?? null },
              { onConflict: "id", ignoreDuplicates: true }
            );
          } catch (e) {
            console.error("[auth] profile upsert failed:", e);
          }
        }
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  session: { strategy: "database" },
});
