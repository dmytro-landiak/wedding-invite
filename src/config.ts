/** Apps Script web app URL: the only backend address in the repo. VITE_API_URL=/__mock uses the dev server's sample guest. */
export const API_URL: string = import.meta.env.VITE_API_URL
  || 'https://script.google.com/macros/s/AKfycbw_G0PSabNGL3_isJYDrerkcoWjpNFbKEOvECJeV9Xo6Z76l19Vys4g-kqWOP1b16aQ/exec';
export const SITE_URL = 'https://dmytro-landiak.github.io/wedding-invite/';
export const TIME_ZONE = 'Europe/Kyiv';
/** Must match PLUS_ONE_LABEL_ in apps-script/Sheets.js. */
export const PLUS_ONE_LABEL = 'Супутник(ця)';
/** Must match DRINKS_ in apps-script/Sheets.js. */
export const DRINKS = ['Біле вино', 'Червоне вино', 'Ігристе', 'Віскі', 'Ром', 'Джин', 'Горілка', 'Безалкогольне'] as const;
