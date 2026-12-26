import type { AdminUserDto } from '../api.dtos';
import type { HttpClient } from '../http/http-client';

/** The accounts of all users (CropWatch staff only; the API's StaffGuard enforces it). */
export interface AdminUsersRepository {
	/** Every account, the latest login first. */
	listUsers(): Promise<AdminUserDto[]>;
}

export class HttpAdminUsersRepository implements AdminUsersRepository {
	readonly #http: HttpClient;

	public constructor(http: HttpClient) {
		this.#http = http;
	}

	public async listUsers(): Promise<AdminUserDto[]> {
		const users = await this.#http.request<AdminUserDto[]>('/admin/users', { method: 'GET' });
		// An API that does not know this address answers with its web page, as a success.
		if (!Array.isArray(users)) throw new Error('This API has no list of users.');
		return users;
	}
}
