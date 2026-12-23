/**
 * Development settings (`ng serve`, `ng build --configuration development`).
 * Production replaces this file with environment.prod.ts (angular.json fileReplacements).
 *
 * Everything here ships to every partner's browser: never put a secret in it.
 */
export const environment = {
  production: false,
  /** The API origin, without `/api`. The local stack of marocsphere-api listens on 8080. */
  apiUrl: 'http://localhost:8080',
  /** The public site: sign-up, public pages of products and experiences. */
  siteUrl: 'http://localhost:4200',
  /** Where staff work, for a staff account that signs in here by mistake (D-36). */
  adminDashUrl: 'http://localhost:4400',
};
