export interface Guest {
  envelopeName: string;
  salutation: string;
  name: string;
  participants: string[];
  plusOne: boolean;
  kids: boolean;
  stay: boolean;
  /** Invited to the afterparty: the programme ends with «Афтепаті» instead of «Завершення святкування». */
  afterparty: boolean;
  /** Not shown on the page any more; kept because the sheet still has the column. */
  task: string;
}

export interface Answer {
  attending: 'yes' | 'no' | '';
  who: string[];
  plusOneName: string;
  kidsCount: number | null;
  /** No longer asked; always '' from this page. */
  kidsAges: string;
  transfer: 'yes' | 'no' | '';
  drinks: string[];
  songs: [string, string, string];
  /** No longer asked; always '' from this page. */
  cottage: 'yes' | 'booked' | 'no' | '';
}

export interface Contact {
  name: string;
  phone: string;
  jarUrl: string;
  /** Used for the jar button when «Банка monobank» is empty. */
  armyUrl: string;
  /** 'YYYY-MM-DD' in Kyiv time, or '' when not set. */
  albumOpen: string;
}

export interface GuestResponse {
  guest: Guest;
  answer: Answer | null;
  contact: Contact;
}

export interface Photo {
  id: string;
  w: number;
  h: number;
  time: string;
}

/** One programme line; '\n' in a title breaks the line. */
export interface ProgramItem {
  time: string;
  title: string;
}

export interface Content {
  couple: { groom: string; bride: string };
  /** ISO date-time with offset: the gathering time, the countdown target. */
  start: string;
  /** Used in the link preview and the album page. */
  dateLabel: string;
  invite: string;
  venue: { name: string; place: string; about: string; mapUrl: string };
  /** The three fixed points of the day; the fourth depends on the guest (`finale`). */
  program: [ProgramItem, ProgramItem, ProgramItem];
  finale: { time: string; party: string; close: string };
  dressCode: { kicker: string; title: string; text: string };
  stay: { title: string; text: string; button: string; url: string };
  ukraine: { title: string; text: string; button: string };
  rsvp: { title: string; text: string; deadline: string };
  album: { title: string; text: string };
  countdown: { kicker: string; title: string };
  closing: { title: string; text: string; wait: string };
  notFound: string;
  fallbackError: string;
}
