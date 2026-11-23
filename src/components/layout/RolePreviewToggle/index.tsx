'use client';

// 開発・レビュー期間限定の表示ロールプレビュー切替。
// 本番では ENABLE_ROLE_PREVIEW が未設定/false のため、previewEnabled=false となり非表示になる。
import { useRole, type Role } from '@/lib/auth/role-context';

const roleLabel: Record<Role, string> = {
  admin: '管理者',
  member: 'メンバー',
};

export const RolePreviewToggle = () => {
  const { actualRole, previewRole, previewEnabled, setPreviewRole } = useRole();

  if (!previewEnabled || !actualRole) return null;

  const effective = previewRole ?? actualRole;

  return (
    <div className='flex items-center gap-1.5 text-xs'>
      <span className='text-gray-400 hidden sm:inline'>表示プレビュー：</span>
      <div className='flex items-center gap-0.5 bg-gray-100 rounded-full p-0.5'>
        {(['admin', 'member'] as const).map((r) => (
          <button
            key={r}
            type='button'
            onClick={() => setPreviewRole(r === actualRole ? null : r)}
            className={`px-2.5 py-1 rounded-full font-semibold transition-colors ${
              effective === r
                ? 'bg-white shadow-sm text-gray-900'
                : 'text-gray-400 hover:text-gray-600'
            }`}
          >
            {roleLabel[r]}
          </button>
        ))}
      </div>
    </div>
  );
};
