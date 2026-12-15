const MINUTE = 60;
const HOUR = 60 * MINUTE;

/*
 * Per IP limits are generous: in the Philippines many people share one mobile-carrier
 * address. The tight ones are per email with an IP or IPv6 block. They count the same
 * whether or not the account exists, so they reveal nothing.
 *
 * A request is limited by its exact address, so requests for aliases (you+x@, Gmail dots)
 * can't use up yours. What one inbox receives is capped as well, but that is counted only
 * when an email is sent, and over it the email is quietly not sent.
 *
 * Emails have one budget per kind, so nobody can use up a member's password resets by
 * signing up with their address.
 */
export const LIMITS = {
  registerIp: { max: 60, seconds: HOUR },
  registerBlock: { max: 120, seconds: HOUR },
  // Sign-ups and resends together, per address and network: requests from elsewhere can't
  // use up yours, and it takes three networks to use up signUpAddress.
  signUpEmailBlock: { max: 4, seconds: HOUR },
  resendIp: { max: 60, seconds: HOUR },
  resendBlock: { max: 120, seconds: HOUR },
  // Confirmation and "you already have an account" emails, from sign-up and resend together,
  // to aliases of one inbox. Not to the address itself (mailboxKey's spelling), so aliases
  // can't silence it. A Gmail address written with dots counts as an alias.
  signUpMailbox: { max: 15, seconds: HOUR },
  // The same emails to the address itself, from any number of networks. Over it they are
  // quietly not sent: an inbox can't be flooded, at the cost that three networks together
  // can hold back one person's sign-up email for an hour.
  signUpAddress: { max: 10, seconds: HOUR },
  // Only against floods: a carrier address can stand for many people, a request costs one
  // lookup, and what reaches anyone is capped by forgotEmail and watched by the email alarm.
  forgotIp: { max: 1000, seconds: HOUR },
  forgotBlock: { max: 2000, seconds: HOUR },
  // Counted only when a reset email is about to go to a confirmed member, by the exact address:
  // requests for aliases or for nobody spend nothing. Over it we answer the same and send
  // nothing, and links already sent keep working. A reset clears it.
  forgotEmail: { max: 5, seconds: HOUR },
  // "Finish signing up", for a forgot request on an unconfirmed address. By inbox, as anyone
  // can make unconfirmed sign-ups for aliases of someone's address and send them this.
  finishSignUpMailbox: { max: 5, seconds: HOUR },
  loginIp: { max: 300, seconds: 10 * MINUTE },
  loginBlock: { max: 600, seconds: 10 * MINUTE },
  // These three count only wrong passwords: the others are given back (routes.js).
  loginEmailIp: { max: 5, seconds: 10 * MINUTE },
  loginEmailBlock: { max: 10, seconds: 10 * MINUTE },
  // Guessing from many addresses: after this many wrong passwords, attempts at the email are
  // spaced out by loginPace instead of refused, so the member gets in once an attack stops.
  // A password reset clears both.
  loginFailures: { max: 10, seconds: HOUR },
  // At most 240 guesses an hour while an attack goes on. The rest are told when the next turn is.
  loginPace: { every: 15 },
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
