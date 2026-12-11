/* ==========================================================================
   Where the site finds its data.
   Empty string = ask the same origin (when the site is served by the backend).
   After the backend is deployed, put its origin here, e.g.
     export const API_BASE = "https://yeg3alo-api.onrender.com";
   If no API answers, the site falls back to the bundled content in data.js so
   the public page never goes blank.
   ========================================================================== */
export const API_BASE = "";
