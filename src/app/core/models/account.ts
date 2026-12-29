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
  /** Since when the address is confirmed. `null`: not yet, and nothing can be published. */
  emailVerifiedAt: string | null;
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

/** The change of address that waits for its link; every field is `null` when none does. */
export interface EmailChange {
  newEmail: string | null;
  askedAt: string | null;
  expiresAt: string | null;
}

/** The two kinds of emails that can be switched off (`true`: sent). */
export interface EmailPreferences {
  reviews: boolean;
  messages: boolean;
}

/** `account` inside the artisan and guide profiles. */
export interface AccountSummary {
  userId: string;
  email: string;
  emailVerifiedAt: string | null;
  /** Since when nothing is sent to this address: the mail server said that it does not exist. */
  emailUndeliverableAt: string | null;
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
