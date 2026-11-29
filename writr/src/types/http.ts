export interface RequestOptions extends RequestInit {
  token?: string | null;
  skipAuth?: boolean;
  _retry?: boolean;
}
