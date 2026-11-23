/**
 * Auth.js（next-auth v5）の設定。
 *
 * Googleログイン後、スプレッドシートの「Users」シート
 * （lib/data/users-repository.ts）と照合してアクセス可否とroleを決定する。
 * 詳細: docs/01-login.md
 */
import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';
import Credentials from 'next-auth/providers/credentials';
import { findUserByEmail } from '@/lib/data/users-repository';
import { DEMO_USERS } from '@/lib/data/demo/seed';
import { demoMode } from '@/lib/demo-mode';

/**
 * 開発用ログインバイパス（Googleを経由せず、その場で管理者セッションを発行する）。
 *
 * proxy.tsが全ページをログイン必須にしているため、AIエージェントや自動テストが
 * Googleログインを経由できず画面を確認できない、という問題への対処。本番では
 * 絶対に有効化されないよう、NODE_ENVとの二重チェックにしている。
 * 発行するメールアドレスは実在しない架空のもの（Usersシートとの照合もスキップする）。
 */
export const devLoginBypassEnabled =
  process.env.NODE_ENV !== 'production' &&
  process.env.ENABLE_DEV_LOGIN_BYPASS === 'true';

const DEV_BYPASS_PROVIDER_ID = 'dev-bypass';
const DEV_BYPASS_EMAIL = 'dev-bypass@local.test';
const DEV_BYPASS_NAME = '開発用テストアカウント';

/**
 * デモ環境（DEMO_MODE=true）のログイン。Googleログインの代わりに、ログイン画面の
 * 「管理者として見る」「サポートメンバーとして見る」ボタンで架空のユーザーとしてログインする。
 * 権限は押したボタンで決まるので、Usersシートとの照合はしない。
 */
const DEMO_PROVIDER_ID = 'demo';

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    ...(demoMode
      ? [
          Credentials({
            id: DEMO_PROVIDER_ID,
            name: 'デモ',
            credentials: { role: {} },
            async authorize(credentials) {
              const demoUser =
                credentials?.role === 'member' ? DEMO_USERS.member : DEMO_USERS.admin;
              return { id: demoUser.email, email: demoUser.email, name: demoUser.name };
            },
          }),
        ]
      : [Google]),
    ...(devLoginBypassEnabled
      ? [
          Credentials({
            id: DEV_BYPASS_PROVIDER_ID,
            name: '開発用ログインバイパス',
            credentials: {},
            async authorize() {
              return {
                id: DEV_BYPASS_EMAIL,
                email: DEV_BYPASS_EMAIL,
                name: DEV_BYPASS_NAME,
              };
            },
          }),
        ]
      : []),
  ],
  pages: {
    signIn: '/login',
    error: '/login',
  },
  callbacks: {
    // src/proxy.ts（auth as proxy）から呼ばれる。未ログインなら/loginへリダイレクトさせる
    authorized({ auth }) {
      return !!auth?.user;
    },
    // Usersシートに登録されていないメールアドレスはログインさせない
    // （開発用バイパスはUsersシートに実在しないため照合をスキップする）
    async signIn({ user, account }) {
      if (account?.provider === DEV_BYPASS_PROVIDER_ID) return true;
      if (account?.provider === DEMO_PROVIDER_ID) return true;
      if (!user.email) return false;
      const record = await findUserByEmail(user.email);
      return !!record;
    },
    async jwt({ token, user, account }) {
      if (account?.provider === DEV_BYPASS_PROVIDER_ID) {
        token.role = 'admin';
        token.name = DEV_BYPASS_NAME;
        return token;
      }
      if (account?.provider === DEMO_PROVIDER_ID) {
        token.role = user?.email === DEMO_USERS.member.email ? 'member' : 'admin';
        token.name = user?.name;
        return token;
      }
      if (user?.email) {
        const record = await findUserByEmail(user.email);
        if (record) {
          token.role = record.role;
          token.name = record.name;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.role = token.role;
      }
      return session;
    },
  },
});
