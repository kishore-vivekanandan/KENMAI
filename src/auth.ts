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

              // Auto-follow the admin account so the welcome post appears
              // in every new user's feed immediately.
              const adminId = process.env.KAENMAI_ADMIN_PROFILE_ID;
              if (adminId && result.id !== adminId) {
                await supabase.from("follows").insert(
                  { follower_id: result.id, followee_id: adminId }
                );
              }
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
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (!(await isInvited(user.email))) return false;

      // Strict OAuth account linking: if this providerAccountId is already
      // linked to a user, the email must match exactly.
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
    async session({ session, user, token }) {
      if (session.user && user) {
        session.user.id = user.id;
        session.user.sessionToken = (token as { sessionToken?: string }).sessionToken;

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
