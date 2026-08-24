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
              // Non-fatal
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
    // Email/password: validate against Supabase Auth, then look up (or create)
    // the matching authjs_users row so Auth.js can issue a session token.
    Credentials({
      id: "email-password",
      credentials: {
        email: {},
        password: {},
      },
      async authorize(credentials) {
        const email = (credentials?.email as string | undefined)?.trim().toLowerCase();
        const password = credentials?.password as string | undefined;
        if (!email || !password) return null;
        if (!isInvited(email)) return null;

        console.log("[auth:credentials] authorize attempt for:", email);

        const anonClient = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
        );
        const { data, error } = await anonClient.auth.signInWithPassword({ email, password });
        if (error || !data.user) {
          console.log("[auth:credentials] supabase auth failed:", error?.message);
          return null;
        }
        console.log("[auth:credentials] supabase auth ok, looking up authjs_users for:", email);

        // Look up the authjs_users row by email
        const adminClient = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_ROLE_KEY!
        );
        const { data: existing } = await adminClient
          .from("authjs_users")
          .select("id, name, email, image")
          .eq("email", email)
          .maybeSingle();

        if (existing) {
          console.log("[auth:credentials] found authjs_users row:", existing.id);
          return { id: existing.id, name: existing.name, email: existing.email, image: existing.image };
        }

        console.log("[auth:credentials] no authjs_users row found, creating one for:", email);

        // No authjs_users row yet — insert one so Auth.js can issue a session.
        // Use the email prefix as a fallback display name.
        const fallbackName = data.user.user_metadata?.full_name ?? email.split("@")[0];
        const { data: created } = await adminClient
          .from("authjs_users")
          .insert({ email, name: fallbackName, emailVerified: new Date().toISOString() })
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
      // Invite gate
      if (!isInvited(user.email)) return false;

      // For Credentials, invite check already happened in authorize()
      if (account?.provider === "email-password") return true;

      // Strict account linking for OAuth: if this providerAccountId is already
      // linked to a user, the email must match exactly to prevent mislinked accounts.
      if (account && user.email) {
        const supabase = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_ROLE_KEY!
        );
        const { data: existingAccount } = await supabase
          .from("authjs_accounts")
          .select("userId")
          .eq("provider", account.provider)
          .eq("providerAccountId", account.providerAccountId)
          .maybeSingle();

        if (existingAccount?.userId) {
          const { data: linkedUser } = await supabase
            .from("authjs_users")
            .select("email")
            .eq("id", existingAccount.userId)
            .maybeSingle();

          const linkedEmail = linkedUser?.email as string | null;
          if (linkedEmail && linkedEmail.toLowerCase() !== user.email.toLowerCase()) {
            console.error(
              `[auth] blocked mismatched account link: ` +
              `incoming=${user.email} already linked to=${linkedEmail}`
            );
            return false;
          }
        }
      }

      return true;
    },
    async session({ session, user }) {
      if (session.user && user) {
        session.user.id = user.id;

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
      } else {
        console.error("[auth] session callback: missing session.user or user");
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
