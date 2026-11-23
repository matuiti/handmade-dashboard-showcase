'use client';

/**
 * member向けUI制御（編集ボタン非表示など）のためのロールコンテキスト。
 *
 * サーバー側の実際のセッション（actualRole）に加えて、開発・レビュー期間限定の
 * 「表示ロールプレビュー」を持つ。プレビューは見た目（編集ボタンの表示/非表示）だけを
 * 切り替えるものであり、実際の権限（API呼び出し時のadminチェック）には一切影響しない。
 * 本当の安全対策は変わらず lib/auth/require-admin.ts のサーバー側再チェックが担う。
 * 詳細: docs/01-login.md
 */
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

export type Role = 'admin' | 'member';

type RoleContextValue = {
  actualRole: Role | undefined;
  role: Role | undefined;
  isAdmin: boolean;
  previewRole: Role | null;
  previewEnabled: boolean;
  setPreviewRole: (role: Role | null) => void;
  // ログイン中の本人のメールアドレス。Users管理画面(/users)で、
  // 自分自身の削除・降格ボタンを非表示にする判定に使う（decisions/16参照）。
  currentUserEmail: string | undefined;
};

const RoleContext = createContext<RoleContextValue | null>(null);

const STORAGE_KEY = 'handmade-dashboard:role-preview';

export function RoleProvider({
  actualRole,
  previewEnabled,
  currentUserEmail,
  children,
}: {
  actualRole: Role | undefined;
  previewEnabled: boolean;
  currentUserEmail: string | undefined;
  children: ReactNode;
}) {
  const [previewRole, setPreviewRoleState] = useState<Role | null>(null);

  // ブラウザリロード後もプレビュー状態を保てるよう、localStorageから復元する
  // （他ページのeffect同様、setStateはPromiseコールバック内で行いreact-hooks/set-state-in-effectを回避）
  useEffect(() => {
    if (!previewEnabled) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'admin' || saved === 'member') {
        setPreviewRoleState(saved);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [previewEnabled]);

  const setPreviewRole = (role: Role | null) => {
    setPreviewRoleState(role);
    if (role) {
      window.localStorage.setItem(STORAGE_KEY, role);
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  };

  const role = previewEnabled && previewRole ? previewRole : actualRole;

  return (
    <RoleContext.Provider
      value={{
        actualRole,
        role,
        isAdmin: role === 'admin',
        previewRole,
        previewEnabled,
        setPreviewRole,
        currentUserEmail,
      }}
    >
      {children}
    </RoleContext.Provider>
  );
}

export function useRole() {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error('useRole must be used within RoleProvider');
  return ctx;
}
