import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import Google from "next-auth/providers/google";
import LinkedIn from "next-auth/providers/linkedin";
import Credentials from "next-auth/providers/credentials";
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
    // Credentials provider validates email/password against Supabase Auth,
    // then returns the user so Auth.js creates a proper authjs_sessions row.
    // This ensures auth() works correctly for email users on all pages.
    Credentials({
      credentials: {
        email: { type: "email" },
        password: { type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email as string | undefined;
        const password = credentials?.password as string | undefined;
        if (!email || !password) return null;

        if (!isInvited(email)) return null;

        const supabase = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
        );
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error || !data.user) return null;

        // Find or create an authjs_users row for this email so Auth.js can
        // issue a session token — using service role to look up by email.
        const adminSupabase = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_ROLE_KEY!
        );
        const { data: existing } = await adminSupabase
          .from("authjs_users")
          .select("id, name, email, image")
          .eq("email", email)
          .maybeSingle();

        if (existing) {
          return { id: existing.id, name: existing.name, email: existing.email, image: existing.image };
        }

        // No authjs_users row yet — create one so the session can be stored.
        const { data: created } = await adminSupabase
          .from("authjs_users")
          .insert({ email, name: data.user.user_metadata?.full_name ?? email.split("@")[0] })
          .select("id, name, email, image")
          .single();

        return created
          ? { id: created.id, name: created.name, email: created.email, image: created.image }
          : null;
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      // Credentials provider already checks isInvited in authorize().
      // For OAuth providers, check here before session or profile is created.
      if (account?.provider !== "credentials" && !isInvited(user.email)) return false;
      return true;
    },
    async session({ session, user }) {
      if (session.user && user) {
        session.user.id = user.id;

        // Ensure profile exists — runs on every session load as a safety net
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
