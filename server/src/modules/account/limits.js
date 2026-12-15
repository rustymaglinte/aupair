const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/*
 * The password is asked for again before anything that would hand over the account. Only
 * wrong passwords count against these: a right one is given back (reauth.js).
 */
export const LIMITS = {
  reauthUser: { max: 5, seconds: 10 * MINUTE },
  reauthIp: { max: 100, seconds: 10 * MINUTE },
  // The operations' own count only when they go through.
  changeEmailUser: { max: 5, seconds: HOUR },
  // Not by the new address alone: anyone could name someone's address and use up its budget.
  // By address and network, as signUpEmailBlock does.
  changeEmailBlock: { max: 4, seconds: HOUR },
  // What reaches one inbox, counted when an email is sent; over it, none is (as signUpAddress
  // and signUpMailbox in modules/auth/limits.js).
  changeEmailAddress: { max: 10, seconds: HOUR },
  changeEmailMailbox: { max: 15, seconds: HOUR },
  confirmEmailChangeIp: { max: 200, seconds: 10 * MINUTE },
  confirmEmailChangeUser: { max: 10, seconds: 10 * MINUTE },
  exportUser: { max: 5, seconds: DAY },
};
