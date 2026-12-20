import type {
  AuthUser,
  ChangePasswordPayload,
  LoginPayload,
  RegisterPayload,
  UpdateProfilePayload,
} from "../types/auth";
import { api } from "./api";

interface ApiSuccess<T> {
  success: true;
  data: T;
}

export async function registerRequest(
  payload: RegisterPayload
): Promise<AuthUser> {
  const res = await api.post<ApiSuccess<{ user: AuthUser }>>(
    "/auth/register",
    payload
  );
  return res.data.data.user;
}

export async function loginRequest(payload: LoginPayload): Promise<AuthUser> {
  const res = await api.post<ApiSuccess<{ user: AuthUser }>>(
    "/auth/login",
    payload
  );
  return res.data.data.user;
}

export async function logoutRequest(): Promise<void> {
  await api.post("/auth/logout");
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const res = await api.get<ApiSuccess<{ user: AuthUser }>>("/auth/me");
  return res.data.data.user;
}

export async function updateProfileRequest(
  payload: UpdateProfilePayload
): Promise<AuthUser> {
  const res = await api.patch<ApiSuccess<{ user: AuthUser }>>(
    "/auth/profile",
    payload
  );
  return res.data.data.user;
}

export async function changePasswordRequest(
  payload: ChangePasswordPayload
): Promise<{ user: AuthUser; message: string }> {
  const res = await api.post<ApiSuccess<{ user: AuthUser; message: string }>>(
    "/auth/change-password",
    payload
  );
  return res.data.data;
}
