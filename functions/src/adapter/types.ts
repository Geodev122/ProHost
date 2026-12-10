/**
 * The data shapes ProHost hands to the social agent over HTTPS (agentAdapter.ts). The agent moved to its own project and repo
 * (Geodev122/social-agent, 1 Dec 2026); its copy of these types must stay field-for-field the same (its httpAdapter.ts).
 */

/** How a slot is booked/priced (person = per attendee). */
export type PriceUnit = "hour" | "shift" | "day" | "month" | "person";
export interface RoomRow {
  id: string; code: string; name: string; type: string; capacity: number | null;
  /** How its slots are booked (hour, shift, day, month). */ offered: PriceUnit;
  price: number | null; priceUnit: PriceUnit | null; amenities: string[];
}
/** One publicly browsable listing as the agent may see it: never owner names, phones or emails. */
export interface ListingRow {
  id: string; code: string; title: string; category: string; country: string; city: string; /** English copy of a city typed in another language (app 1.0.45). */ cityEn: string; area: string; verified: boolean;
  rooms: RoomRow[]; features: string[]; views: number; inquiries: number; favorites: number; bookings: number; createdAt: number;
}

/**
 * Read-only picture of a ProHost account, looked up ONLY after the person gave their registration email in
 * reply to a question that asked permission for exactly this. The email is self-declared and unverified, so the
 * result steers the agent's guidance and is never recited back to the person.
 */
export interface Insight {
  found: boolean;
  role?: "SPECIALIST" | "PRO_HOST" | "ADMIN" | string;
  premiumActive?: boolean;
  premiumLapsed?: boolean;
  listings: number;
  published: number;
  drafts: number;
  rentals: number;
  lastRentalStatus?: string;
  hasPhoto?: boolean;
  hasWhatsApp?: boolean;
  hasLocation?: boolean;
  daysSinceSignIn?: number;
}
