import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { compare } from "bcryptjs";
import { z } from "zod";
import { userTable, workspaceMemberTable } from "@/lib/server/schema";
import { store } from "@/lib/server/store";

const credentialsSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128),
});

export const authOptions: NextAuthOptions = {
  secret: process.env.AUTH_SECRET,
  session: { strategy: "jwt", maxAge: 60 * 60 * 8 },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Email and password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(rawCredentials) {
        const parsed = credentialsSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;
        const user = await store.selectOne(userTable, {
          where: { email: parsed.data.email.trim().toLowerCase() },
        });
        const membership = user
          ? await store.selectOne(workspaceMemberTable, {
              where: { user_id: user.id },
              orderBy: { created_date: "asc" },
            })
          : null;
        if (
          !user ||
          !user.email_verified ||
          !membership ||
          !(await compare(parsed.data.password, user.password_hash))
        )
          return null;
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: membership.role,
          workspaceId: membership.workspace_id,
          sessionVersion: user.session_version,
        };
      },
    }),
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? [
          GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          }),
        ]
      : []),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider !== "google") return true;
      if (!user.email) return false;
      return !!(await store.selectOne(userTable, {
        where: { email: user.email.trim().toLowerCase() },
        select: { id: true },
      }));
    },
    async jwt({ token, user, account, trigger }) {
      if (user) {
        if (account?.provider === "google" && user.email) {
          const localUser = await store.selectOne(userTable, {
            where: { email: user.email.trim().toLowerCase() },
          });
          const membership = localUser
            ? await store.selectOne(workspaceMemberTable, {
                where: { user_id: localUser.id },
                orderBy: { created_date: "asc" },
              })
            : null;
          if (!localUser || !membership) return token;
          token.name = localUser.name;
          token.userId = localUser.id;
          token.workspaceId = membership.workspace_id;
          token.workspaceRole = membership.role;
          token.sessionVersion = localUser.session_version;
        } else {
          token.name = user.name;
          token.userId = user.id;
          token.workspaceId = (user as typeof user & { workspaceId: string }).workspaceId;
          token.workspaceRole = (user as typeof user & { role: string }).role;
          token.sessionVersion = (user as typeof user & { sessionVersion: number }).sessionVersion;
        }
      } else if (trigger === "update" && token.userId) {
        const currentUser = await store.selectOne(userTable, {
          where: { id: String(token.userId) },
          select: { name: true },
        });
        if (currentUser) token.name = currentUser.name;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.name = typeof token.name === "string" ? token.name : null;
        session.user.id = String(token.userId ?? token.sub ?? "");
        session.user.workspaceId = String(token.workspaceId ?? "");
        session.user.workspaceRole = String(token.workspaceRole ?? "");
        session.user.sessionVersion = Number(token.sessionVersion ?? 0);
      }
      return session;
    },
  },
};
