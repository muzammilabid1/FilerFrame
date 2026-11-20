import "next-auth";

declare module "next-auth" {
  interface Session {
    user?: {
      id: string;
      workspaceId: string;
      workspaceRole: string;
      sessionVersion: number;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    userId?: string;
    workspaceId?: string;
    workspaceRole?: string;
    sessionVersion?: number;
  }
}
