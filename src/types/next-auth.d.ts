import type { DefaultSession } from 'next-auth';

// セッション・JWTに、Usersシート由来のroleを持たせるための型拡張。
declare module 'next-auth' {
  interface Session {
    user: {
      role?: 'admin' | 'member';
    } & DefaultSession['user'];
  }
}

// next-auth/jwt は @auth/core/jwt を re-export しているだけで、JWT型の実体は
// @auth/core/jwt側にあるため、型拡張はそちらに対して行う必要がある。
declare module '@auth/core/jwt' {
  interface JWT {
    role?: 'admin' | 'member';
  }
}
