import type { NextAuthConfig } from "next-auth";

// Edge-safe config (no bcrypt, no database). Used by the middleware.
export default {
  pages: { signIn: "/admin/login" },
  providers: [],
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const path = nextUrl.pathname;
      // Signed-out pages: sign in, and the forgotten-password pair
      if (path === "/admin/login" || path === "/admin/forgot" || path === "/admin/reset") return true;
      if (path.startsWith("/admin")) return !!auth?.user;
      return true;
    },
  },
} satisfies NextAuthConfig;
