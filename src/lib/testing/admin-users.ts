import type { AdminUserDto } from '#lib/api/api.dtos.ts';

/** An account of the staff's user list, for tests. */
export function adminUser(overrides: Partial<AdminUserDto> = {}): AdminUserDto {
	return {
		userId: 'user-1',
		email: 'ada@example.com',
		fullName: null,
		createdAt: '2025-03-01T03:00:00Z',
		lastLoginAt: '2026-12-26T03:00:00Z',
		lastActiveAt: '2026-12-26T03:00:00Z',
		banned: false,
		requestsToday: 0,
		refusedToday: 0,
		requestsPerDay: 0,
		...overrides
	};
}
