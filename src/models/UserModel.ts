/** Normalised (camelCase) user used by the UI. */
export interface AuthUser {
  id: number;
  name: string;
  username: string;
  phoneNumber: string;
  email: string;
  isAdmin: boolean;
  isSuperuser: boolean;
  /** Filled from /accounts/profile/ */
  referralCode?: string;
  referralLink?: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface Tokens {
  access: string;
  refresh: string;
}

/** Raw shapes returned by the backend */
export interface ApiLoginUser {
  id: number;
  name: string;
  username: string;
  phone_number: string;
  email: string;
  is_admin?: boolean;
  is_superuser?: boolean;
}

export interface ApiProfile extends ApiLoginUser {
  referral_code: string;
  referral_link: string;
}

export const isAdminUser = (u: Pick<AuthUser, 'isAdmin' | 'isSuperuser'>): boolean => u.isAdmin || u.isSuperuser;

export interface RegisterRequest {
  name: string;
  username: string;
  phone_number: string;
  email?: string;
  password: string;
}
