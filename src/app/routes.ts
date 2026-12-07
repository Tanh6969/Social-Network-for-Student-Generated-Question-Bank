import type { MainTab, Role } from '../features/demo/types';

export const tabPaths: Record<MainTab, string> = {
  feed: '/feed',
  bank: '/bank',
  'lecturer-bank': '/lecturer-bank',
  propose: '/propose',
  game: '/games',
  friends: '/friends',
  review: '/review',
  classes: '/classes',
  messenger: '/messages',
  profile: '/profile',
  cosmetics: '/cosmetics',
  settings: '/settings',
  exams: '/exams',
  search: '/search',
};

export function profilePath(userId: string | null): string {
  return userId
    ? `${tabPaths.profile}/${encodeURIComponent(userId)}`
    : tabPaths.profile;
}

export function profileUserIdFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/profile\/([^/]+)\/?$/u);
  if (!match) return null;

  try {
    return decodeURIComponent(match[1]) || null;
  } catch {
    return null;
  }
}

export function tabFromPath(pathname: string): MainTab | null {
  if (pathname === tabPaths.profile || profileUserIdFromPath(pathname))
    return 'profile';

  return (
    (Object.entries(tabPaths).find(
      ([, path]) => pathname === path,
    )?.[0] as MainTab) ?? null
  );
}

export function postLoginDestination(search: string): string {
  const next = new URLSearchParams(search).get('next');
  if (!next || !next.startsWith('/') || next.startsWith('//'))
    return tabPaths.feed;
  const pathname = next.split(/[?#]/u)[0];
  return tabFromPath(pathname) ? next : tabPaths.feed;
}

export function canAccessTab(role: Role, tab: MainTab): boolean {
  const lecturerOnlyTabs: MainTab[] = ['review', 'lecturer-bank', 'exams', 'classes'];
  // Đề xuất bộ câu hỏi là việc của sinh viên; giảng viên chỉ chọn câu vào ngân hàng đề.
  const studentOnlyTabs: MainTab[] = ['propose'];
  if (role === 'LECTURER') return !studentOnlyTabs.includes(tab);
  return !lecturerOnlyTabs.includes(tab);
}
