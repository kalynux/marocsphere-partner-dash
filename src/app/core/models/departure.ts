/** A departure on a fixed date (`docs/partner/departures.md`). */
export interface Departure {
  id: string;
  status: 'PROPOSED' | 'OPEN' | 'CONFIRMED' | 'CANCELLED';
  title: string;
  description: string;
  city: string;
  meetingPoint: string;
  /** Calendar days, and `09:00` in Morocco. */
  startDate: string;
  startTime: string;
  endDate: string;
  decideBy: string;
  minPeople: number;
  maxPeople: number;
  peopleCount: number;
  pricePerPerson: number;
  included: string[];
  programme: DepartureStep[];
  languages: string[];
  past: boolean;
  /** The licensed agency that sells it and pays the guide; null: the travellers pay the guide. */
  seller: { name: string; licenceNumber: string } | null;
  /** The team is checking something: it is off the site meanwhile. */
  paused: boolean;
  cancelCause: 'MINIMUM_NOT_REACHED' | 'NOT_APPROVED' | 'HOST' | 'STAFF' | 'HOST_LEFT' | null;
  cancelReason: string | null;
}

export interface DepartureStep {
  day: number;
  title: string;
  details: string | null;
}

export type DepartureRequest = Pick<
  Departure,
  'title' | 'description' | 'city' | 'meetingPoint' | 'startDate' | 'startTime' | 'endDate' | 'decideBy' | 'included' | 'programme' | 'languages'
> & { minPeople: number | null; maxPeople: number | null; pricePerPerson: number | null };

export interface DepartureSeat {
  id: string;
  name: string | null;
  people: number;
  note: string | null;
  /** `WAITING`: not in it, there was no room. */
  status: 'JOINED' | 'WAITING' | 'LEFT' | 'REMOVED';
  since: string;
  /** When they said, in the last three days, that they still come. */
  comingAt: string | null;
}
