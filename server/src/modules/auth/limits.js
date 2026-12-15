const MINUTE = 60;
const HOUR = 60 * MINUTE;

/*
 * Per IP limits are generous: in the Philippines many people share one mobile-carrier
 * address. The tight ones are per email with an IP or IPv6 block. They count the same
 * whether or not the account exists, so they reveal nothing.
 *
 * Emails have one budget per kind, so nobody can use up a member's password resets by
 * signing up with their address.
 */
export const LIMITS = {
  registerIp: { max: 60, seconds: HOUR },
  registerBlock: { max: 120, seconds: HOUR },
  registerMailbox: { max: 5, seconds: HOUR },
  resendIp: { max: 60, seconds: HOUR },
  resendBlock: { max: 120, seconds: HOUR },
  resendMailbox: { max: 5, seconds: HOUR },
  forgotIp: { max: 60, seconds: HOUR },
  forgotBlock: { max: 120, seconds: HOUR },
  // Counted only when a reset email is about to go to a confirmed member, by the exact address:
  // requests for aliases or for nobody spend nothing. Over it we answer the same and send
  // nothing, and links already sent keep working. A reset clears it.
  forgotEmail: { max: 5, seconds: HOUR },
  // "Finish signing up", for a forgot request on an unconfirmed address. By inbox, as anyone
  // can make unconfirmed sign-ups for aliases of someone's address and send them this.
  finishSignUpMailbox: { max: 5, seconds: HOUR },
  loginIp: { max: 300, seconds: 10 * MINUTE },
  loginBlock: { max: 600, seconds: 10 * MINUTE },
  loginEmailIp: { max: 5, seconds: 10 * MINUTE },
  loginEmailBlock: { max: 10, seconds: 10 * MINUTE },
  // Stops guessing from many addresses. A password reset clears it.
  loginEmail: { max: 100, seconds: HOUR },
  verifyIp: { max: 200, seconds: 10 * MINUTE },
  verifyUser: { max: 10, seconds: 10 * MINUTE },
  resetIp: { max: 100, seconds: 10 * MINUTE },
  accountUser: { max: 30, seconds: 10 * MINUTE },
};

/** The inbox behind an address: you+anything@ is you@, and Gmail ignores dots. */
export function mailboxKey(email) {
  const at = email.lastIndexOf('@');
  let domain = email.slice(at + 1);
  let local = email.slice(0, at).split('+')[0] || email.slice(0, at);
  if (domain === 'googlemail.com') domain = 'gmail.com';
  if (domain === 'gmail.com') local = local.replaceAll('.', '');
  return `${local}@${domain}`;
}
