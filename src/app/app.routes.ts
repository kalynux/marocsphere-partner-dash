import { Routes } from '@angular/router';
import { guestGuard, partnerGuard, roleGuard } from '@core/auth/guards';

export const routes: Routes = [
  { path: 'login', canActivate: [guestGuard], loadComponent: () => import('@features/auth/login-page').then((m) => m.LoginPage) },
  // The addresses the mails link to, open to everyone: never rename them.
  { path: 'forgot-password', loadComponent: () => import('@features/auth/forgot-password-page').then((m) => m.ForgotPasswordPage) },
  { path: 'reset-password', loadComponent: () => import('@features/auth/reset-password-page').then((m) => m.ResetPasswordPage) },
  { path: 'verify-email', loadComponent: () => import('@features/auth/verify-email-page').then((m) => m.VerifyEmailPage) },
  { path: 'change-email', loadComponent: () => import('@features/auth/change-email-page').then((m) => m.ChangeEmailPage) },
  {
    path: '',
    canActivate: [partnerGuard],
    loadComponent: () => import('@features/layout/shell').then((m) => m.Shell),
    children: [
      { path: '', loadComponent: () => import('@features/overview/overview-page').then((m) => m.OverviewPage) },
      { path: 'profile', loadComponent: () => import('@features/profile/profile-page').then((m) => m.ProfilePage) },

      // The artisan's
      {
        path: 'products',
        canActivate: [roleGuard('ARTISAN')],
        loadComponent: () => import('@features/products/products-page').then((m) => m.ProductsPage),
      },
      {
        path: 'products/:id',
        canActivate: [roleGuard('ARTISAN')],
        loadComponent: () => import('@features/products/product-page').then((m) => m.ProductPage),
      },
      {
        path: 'sustainability',
        canActivate: [roleGuard('ARTISAN')],
        loadComponent: () => import('@features/sustainability/sustainability-page').then((m) => m.SustainabilityPage),
      },
      {
        path: 'orders',
        canActivate: [roleGuard('ARTISAN')],
        loadComponent: () => import('@features/orders/orders-page').then((m) => m.OrdersPage),
      },
      {
        path: 'orders/:id',
        canActivate: [roleGuard('ARTISAN')],
        loadComponent: () => import('@features/orders/order-page').then((m) => m.OrderPage),
      },

      // The guide's
      {
        path: 'experiences',
        canActivate: [roleGuard('GUIDE')],
        loadComponent: () => import('@features/experiences/experiences-page').then((m) => m.ExperiencesPage),
      },
      {
        path: 'experiences/:id',
        canActivate: [roleGuard('GUIDE')],
        loadComponent: () => import('@features/experiences/experience-page').then((m) => m.ExperiencePage),
      },
      {
        path: 'departures',
        canActivate: [roleGuard('GUIDE')],
        loadComponent: () => import('@features/departures/departures-page').then((m) => m.DeparturesPage),
      },
      {
        path: 'departures/:id',
        canActivate: [roleGuard('GUIDE')],
        loadComponent: () => import('@features/departures/departure-page').then((m) => m.DeparturePage),
      },
      {
        path: 'private-tour',
        canActivate: [roleGuard('GUIDE')],
        loadComponent: () => import('@features/private-tour/private-tour-page').then((m) => m.PrivateTourPage),
      },

      // Both
      { path: 'reservations', loadComponent: () => import('@features/reservations/reservations-page').then((m) => m.ReservationsPage) },
      { path: 'reservations/:id', loadComponent: () => import('@features/reservations/reservation-page').then((m) => m.ReservationPage) },
      { path: 'reviews', loadComponent: () => import('@features/reviews/reviews-page').then((m) => m.ReviewsPage) },
      { path: 'messages', loadComponent: () => import('@features/messages/messages-page').then((m) => m.MessagesPage) },
      { path: 'support', loadComponent: () => import('@features/support/support-page').then((m) => m.SupportPage) },
      { path: 'notifications', loadComponent: () => import('@features/notifications/notifications-page').then((m) => m.NotificationsPage) },
      { path: 'earnings', loadComponent: () => import('@features/earnings/earnings-page').then((m) => m.EarningsPage) },
      { path: 'payouts/:id', loadComponent: () => import('@features/earnings/payout-page').then((m) => m.PayoutPage) },
      { path: 'payout-account', loadComponent: () => import('@features/earnings/payout-account-page').then((m) => m.PayoutAccountPage) },
      { path: '**', loadComponent: () => import('@features/not-found/not-found-page').then((m) => m.NotFoundPage) },
    ],
  },
];
