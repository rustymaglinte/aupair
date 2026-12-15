const MINUTE = 60;
const HOUR = 60 * MINUTE;

export const LIMITS = {
  // Autosave runs about half a second after typing stops.
  draftUser: { max: 120, seconds: MINUTE },
  publishUser: { max: 10, seconds: HOUR },
  // Against scraping. Generous: many people can share one carrier address.
  browseIp: { max: 600, seconds: 10 * MINUTE },
};
