import { PROD_API_URL } from './apiUrl';

/** The backend (src/apiUrl.ts). VITE_API_URL=/__mock uses the dev server's sample guest. */
export const API_URL: string = import.meta.env.VITE_API_URL || PROD_API_URL;
export const SITE_URL = 'https://dmytro-landiak.github.io/wedding-invite/';
export const TIME_ZONE = 'Europe/Kyiv';
/** Must match PLUS_ONE_LABEL_ in apps-script/Sheets.js. */
export const PLUS_ONE_LABEL = 'Супутник(ця)';
/** Must match DRINKS_ in apps-script/Sheets.js. */
export const DRINKS = ['Біле вино', 'Червоне вино', 'Ігристе', 'Віскі', 'Ром', 'Джин', 'Горілка', 'Безалкогольне'] as const;
