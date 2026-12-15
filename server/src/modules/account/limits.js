const MINUTE = 60;

/*
 * The password is asked for again before anything that would hand over the account. Only
 * wrong passwords count against these: a right one is given back (reauth.js).
 */
export const LIMITS = {
  reauthUser: { max: 5, seconds: 10 * MINUTE },
  reauthIp: { max: 100, seconds: 10 * MINUTE },
};
