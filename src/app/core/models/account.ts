export type Role =
  | 'CLIENT'
  | 'ARTISAN'
  | 'GUIDE'
  | 'DMC'
  | 'SUPPORT'
  | 'ADMIN'
  | 'ADMIN_DATA'
  | 'SUPER_ADMIN'
  | 'DEVELOPER';

/** The two roles this app is for. */
export type PartnerRole = 'ARTISAN' | 'GUIDE';

/** The signed-in user (`GET /api/account/me`, the login answer). */
export interface Account {
  id: string;
  email: string;
  role: Role;
  firstName: string;
  lastName: string;
  phone: string | null;
  nationality: string | null;
  preferredLanguage: string;
  profileId: string | null;
  createdAt: string;
}

export interface SessionAnswer {
  user: Account;
  expiresAt: string;
}

/** `PUT /api/account/me`: the whole identity (a field left out is cleared). */
export interface AccountFields {
  firstName: string;
  lastName: string;
  phone: string | null;
  nationality: string | null;
  preferredLanguage: string | null;
}

/** `account` inside the artisan and guide profiles. */
export interface AccountSummary {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  nationality: string | null;
  preferredLanguage: string;
  createdAt: string;
}

/** A postal address: a pick-up address, a workshop's meeting place, an order's delivery address. */
export interface Address {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  postalCode?: string | null;
  countryCode: string;
}
