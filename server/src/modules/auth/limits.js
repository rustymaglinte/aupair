const MINUTE = 60;
const HOUR = 60 * MINUTE;

/*
 * Per IP limits are generous: in the Philippines many people share one mobile-carrier
 * address. The tight limits are per email, or per email and IP, and count the same
 * whether or not the account exists, so they reveal nothing.
 */
export const LIMITS = {
  registerIp: { max: 20, seconds: HOUR },
  loginIp: { max: 50, seconds: 10 * MINUTE },
  loginEmailIp: { max: 5, seconds: 10 * MINUTE },
  // Stops guessing from many addresses. Higher, so one attacker can't easily lock a member out.
  loginEmail: { max: 100, seconds: HOUR },
  // Everything that emails an address shares this, so nobody's inbox can be flooded.
  emailTo: { max: 5, seconds: HOUR },
  emailIp: { max: 20, seconds: HOUR },
  verifyIp: { max: 50, seconds: 10 * MINUTE },
  verifyUser: { max: 10, seconds: 10 * MINUTE },
  resetIp: { max: 30, seconds: 10 * MINUTE },
  accountUser: { max: 30, seconds: 10 * MINUTE },
};
