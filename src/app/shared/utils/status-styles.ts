/** Badge colours by status (Tailwind classes). */

const GREY = 'bg-muted text-muted-foreground';
const AMBER = 'bg-amber-100 text-amber-800';
const GREEN = 'bg-emerald-100 text-emerald-800';
const BLUE = 'bg-sky-100 text-sky-800';
const RED = 'bg-red-100 text-red-800';

export function bookingStatusClasses(status: string): string {
  switch (status) {
    case 'AWAITING_CONFIRMATION':
      return AMBER;
    case 'CONFIRMED':
      return BLUE;
    case 'COMPLETED':
      return GREEN;
    case 'REJECTED':
    case 'CANCELLED':
    case 'NO_SHOW':
      return RED;
    default:
      return GREY;
  }
}

export function orderStatusClasses(status: string): string {
  switch (status) {
    case 'TO_SHIP':
      return AMBER;
    case 'SHIPPED':
      return BLUE;
    case 'DELIVERED':
      return GREEN;
    case 'DELIVERY_FAILED':
    case 'RETURNED':
    case 'CANCELLED':
      return RED;
    default:
      return GREY;
  }
}

export function departureStatusClasses(status: string): string {
  switch (status) {
    case 'PROPOSED':
      return AMBER;
    case 'OPEN':
      return BLUE;
    case 'CONFIRMED':
      return GREEN;
    case 'CANCELLED':
      return RED;
    default:
      return GREY;
  }
}

export function publishStatusClasses(status: string): string {
  switch (status) {
    case 'PUBLISHED':
      return GREEN;
    case 'UNPUBLISHED':
      return AMBER;
    default:
      return GREY;
  }
}

export function earningStatusClasses(status: string): string {
  switch (status) {
    case 'HELD':
      return AMBER;
    case 'RELEASED':
      return BLUE;
    case 'PAID':
      return GREEN;
    case 'REVERSED':
    case 'FAILED':
      return RED;
    default:
      return GREY;
  }
}
