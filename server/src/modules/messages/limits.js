const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/*
 * Against one account (or one address) messaging hundreds of members. Starting a
 * conversation counts only when one is created: opening an existing one is free.
 */
export const LIMITS = {
  newConversationUser: { max: 10, seconds: DAY },
  newConversationIp: { max: 60, seconds: DAY },
  messageUserMinute: { max: 30, seconds: MINUTE },
  messageUserDay: { max: 500, seconds: DAY },
  reportUser: { max: 10, seconds: DAY },
  // Against one person reporting through many accounts to flood the owner.
  reportIp: { max: 30, seconds: DAY },
  blockUser: { max: 60, seconds: HOUR },
};
