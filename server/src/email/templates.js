/*
 * Account emails, plain text in the member's language.
 *
 * Never put anything a person typed (a name, say) in these: anyone can sign up with someone
 * else's address, which would let them write their own message to that person in our name.
 */

const SIGN_OFF = {
  en: 'Au Pair Central\nWe never ask for money, your password or your passport by email.',
  fil: 'Au Pair Central\nHindi kami kailanman humihingi ng pera, password o pasaporte sa email.',
};

const TEMPLATES = {
  verifyEmail: {
    en: (link) => ({
      subject: 'Confirm your email for Au Pair Central',
      body: [
        'Open this link and enter the password you chose to confirm your email. It works for 24 hours.',
        link,
        "If you didn't sign up, ignore this email and don't enter any password. The account can't be used unless it's confirmed.",
      ],
    }),
    fil: (link) => ({
      subject: 'Kumpirmahin ang iyong email para sa Au Pair Central',
      body: [
        'Buksan ang link na ito at ilagay ang pinili mong password para makumpirma ang iyong email. Gagana ito nang 24 na oras.',
        link,
        'Kung hindi ikaw ang nag-sign up, balewalain ang email na ito at huwag maglagay ng anumang password. Hindi magagamit ang account hangga’t hindi ito nakukumpirma.',
      ],
    }),
  },
  alreadyRegistered: {
    en: (link) => ({
      subject: 'You already have an Au Pair Central account',
      body: [
        'Someone tried to sign up with this email, which already has an account. Nothing was changed.',
        'If it was you, sign in, or reset your password if you forgot it:',
        link,
      ],
    }),
    fil: (link) => ({
      subject: 'May account ka na sa Au Pair Central',
      body: [
        'May sumubok mag-sign up gamit ang email na ito, na may account na. Walang nabago.',
        'Kung ikaw iyon, mag-sign in, o i-reset ang password kung nakalimutan mo:',
        link,
      ],
    }),
  },
  resetPassword: {
    en: (link) => ({
      subject: 'Reset your Au Pair Central password',
      body: [
        'Open this link to choose a new password. It works once, for 1 hour.',
        link,
        "If you didn't ask for this, ignore this email. Your password hasn't changed.",
      ],
    }),
    fil: (link) => ({
      subject: 'I-reset ang iyong password sa Au Pair Central',
      body: [
        'Buksan ang link na ito para pumili ng bagong password. Isang beses lang itong gagana, sa loob ng 1 oras.',
        link,
        'Kung hindi ikaw ang humiling nito, balewalain ang email na ito. Hindi nabago ang iyong password.',
      ],
    }),
  },
  finishSignUp: {
    en: (link) => ({
      subject: 'Finish signing up for Au Pair Central',
      body: [
        "A password reset was requested, but this email hasn't been confirmed, so there is no account to reset yet.",
        'To choose a password, sign up again with this email. That replaces the earlier sign-up:',
        link,
        "If you didn't ask for this, ignore this email.",
      ],
    }),
    fil: (link) => ({
      subject: 'Tapusin ang pag-sign up sa Au Pair Central',
      body: [
        'May humiling ng password reset, pero hindi pa kumpirmado ang email na ito, kaya wala pang account na ire-reset.',
        'Para pumili ng password, mag-sign up ulit gamit ang email na ito. Papalitan nito ang naunang pag-sign up:',
        link,
        'Kung hindi ikaw ang humiling nito, balewalain ang email na ito.',
      ],
    }),
  },
  passwordChanged: {
    en: (link) => ({
      subject: 'Your Au Pair Central password was changed',
      body: [
        'Your password was changed and every device was signed out.',
        "If this wasn't you, reset your password now, and secure your email account too:",
        link,
      ],
    }),
    fil: (link) => ({
      subject: 'Nabago ang iyong password sa Au Pair Central',
      body: [
        'Nabago ang iyong password at na-sign out ang lahat ng device.',
        'Kung hindi ikaw ito, i-reset agad ang password, at siguruhing ligtas din ang iyong email account:',
        link,
      ],
    }),
  },
  confirmEmailChange: {
    en: (link) => ({
      subject: 'Confirm your new email for Au Pair Central',
      body: [
        "Open this link and enter your password to make this your account's email. It works for 1 hour.",
        link,
        "If you didn't ask for this, ignore this email. Nothing changes unless the password is entered.",
      ],
    }),
    fil: (link) => ({
      subject: 'Kumpirmahin ang iyong bagong email para sa Au Pair Central',
      body: [
        'Buksan ang link na ito at ilagay ang iyong password para gawin itong email ng iyong account. Gagana ito nang 1 oras.',
        link,
        'Kung hindi ikaw ang humiling nito, balewalain ang email na ito. Walang magbabago hangga’t hindi inilalagay ang password.',
      ],
    }),
  },
  emailChangeRequested: {
    en: (link) => ({
      subject: 'A change of email was requested for your Au Pair Central account',
      body: [
        'Someone signed in to your account asked to change its email. It changes only if the link sent to the new address is opened with your password.',
        "If this wasn't you, reset your password now: that cancels the change.",
        link,
      ],
    }),
    fil: (link) => ({
      subject: 'May humiling na palitan ang email ng iyong Au Pair Central account',
      body: [
        'May naka-sign in sa iyong account na humiling na palitan ang email nito. Mapapalitan lang ito kapag binuksan ang link na ipinadala sa bagong address at inilagay ang iyong password.',
        'Kung hindi ikaw ito, i-reset agad ang iyong password: makakansela nito ang pagpapalit.',
        link,
      ],
    }),
  },
  emailChanged: {
    en: (link) => ({
      subject: 'Your Au Pair Central email was changed',
      body: [
        'The email of your Au Pair Central account was changed, and every device was signed out.',
        "If this wasn't you, tell us at once through the contact form:",
        link,
      ],
    }),
    fil: (link) => ({
      subject: 'Napalitan ang email ng iyong Au Pair Central account',
      body: [
        'Napalitan ang email ng iyong Au Pair Central account, at na-sign out ang lahat ng device.',
        'Kung hindi ikaw ito, sabihan agad kami sa contact form:',
        link,
      ],
    }),
  },
  accountDeleted: {
    en: (link) => ({
      subject: 'Your Au Pair Central account was deleted',
      body: [
        'Your account and profile were deleted, and the messages you sent were erased. A copy of a conversation someone reported is kept for safety until 12 months after the report is closed.',
        "If this wasn't you, tell us at once through the contact form:",
        link,
      ],
    }),
    fil: (link) => ({
      subject: 'Nabura na ang iyong Au Pair Central account',
      body: [
        'Nabura na ang iyong account at profile, at binura ang mga mensaheng ipinadala mo. Ang kopya ng usapang ini-report ng iba ay itinatago para sa kaligtasan hanggang 12 buwan matapos isara ang report.',
        'Kung hindi ikaw ito, sabihan agad kami sa contact form:',
        link,
      ],
    }),
  },
};

export const EMAIL_KINDS = Object.keys(TEMPLATES);

export function renderEmail(kind, language, link) {
  const lang = language === 'fil' ? 'fil' : 'en';
  const { subject, body } = TEMPLATES[kind][lang](link);
  return { subject, text: `${[...body, SIGN_OFF[lang]].join('\n\n')}\n` };
}
