import "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      sessionToken?: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
  
  interface AdapterUser {
    sessionToken?: string;
  }
}
