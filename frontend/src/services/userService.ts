// services/userService.ts
import { apiGet, apiPost, apiPut } from './api';
import type { ApiResponse } from '../types/api';
import type { Role } from '../configs/permissions';
import type { ManagedUser } from '../types/user';

export const USERS_KEY = ['users'];

export const getUsers = async (): Promise<ManagedUser[]> => (await apiGet<ApiResponse<ManagedUser[]>>('/users')).data;
export interface InviteUserBody {
  name: string;
  email: string;
  password: string;
  role: Role;
  department: string;
  shift: string;
}

/** Creates an already ACTIVE login with the password the admin typed; the server sends no mail. */
export const inviteUser = (body: InviteUserBody) => apiPost('/users', body);
export const resetUserTwoFactor = (id: string) => apiPost(`/users/${id}/2fa/reset`);
export const approveUser = (id: string, role: Role) => apiPut(`/users/${id}/approve`, { role });
export const rejectUser = (id: string) => apiPut(`/users/${id}/reject`);
export const deactivateUser = (id: string) => apiPut(`/users/${id}/deactivate`);
export const activateUser = (id: string, role: Role) => apiPut(`/users/${id}/activate`, { role });
export const changeUserRole = (id: string, role: Role) => apiPut(`/users/${id}/role`, { role });
