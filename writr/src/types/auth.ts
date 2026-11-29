export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  [key: string]: unknown;
}

export interface CreateUser extends Omit<User, "id"> {
  password: string;
}

export interface LoginUser extends Pick<User, "email"> {
  password: string;
}

export interface ForgotPasswordUser extends Pick<User, "email"> {}

export interface UpdateUser extends Partial<Omit<User, "id">> {
  updatedAt?: string;
}

export interface AuthSession {
  access_token?: string;
  refresh_token?: string;
  expires_at?: number;
}

export interface LoginResponse {
  user: { id: string; email: string; name?: string };
  session: AuthSession;
}

export interface SignupResponse {
  user: { id: string; email: string; name?: string } | null;
  session: AuthSession | null;
}
