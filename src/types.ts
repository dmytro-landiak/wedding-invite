export interface Guest {
  envelopeName: string;
  salutation: string;
  name: string;
  participants: string[];
  plusOne: boolean;
  kids: boolean;
  stay: boolean;
  task: string;
}

export interface Answer {
  attending: 'yes' | 'no' | '';
  who: string[];
  plusOneName: string;
  kidsCount: number | null;
  kidsAges: string;
  transfer: 'yes' | 'no' | '';
  drinks: string[];
  songs: [string, string, string];
  cottage: 'yes' | 'booked' | 'no' | '';
}

export interface Contact {
  name: string;
  phone: string;
  jarUrl: string;
  /** The couple's fundraiser for the army; '' falls back to Content.ukraine.url. */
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

export type ProgramIcon = 'heart' | 'rings' | 'dinner' | 'music';

export interface Content {
  couple: { groom: string; bride: string; initials: string };
  /** ISO date-time with offset. */
  start: string;
  /** When the celebration ends (ISO with offset): the calendar file's end time. */
  end: string;
  dateLabel: string;
  region: string;
  invite: string;
  venue: { name: string; address: string; about: string; mapUrl: string };
  program: { icon: ProgramIcon; title: string; time: string }[];
  dressCode: {
    style: string;
    intro: string;
    swatches: { name: string; hex: string }[];
    looks: { title: string; figure: 'dress' | 'suit'; text: string }[];
    tips: string[];
  };
  stay: { text: string; price: string; phone: string };
  kids: string;
  gifts: string;
  ukraine: { title: string; text: string; button: string; url: string };
  album: { title: string; text: string };
  closing: { title: string; text: string };
  rsvpDeadline: string;
  notFound: string;
  fallbackError: string;
}
