/**
 * "Is this offer safe?" checker.
 *
 * Each question has an answer that raises a concern. A 'danger' answer on its own
 * means "likely scam"; any 'caution' answer means "be careful". Unanswered
 * questions are ignored, so the result can show as people go.
 */
export const QUESTIONS = [
  // Asking an au pair for money is the clearest scam sign.
  { id: 'askedToPay', concernOn: 'yes', level: 'danger' },
  // There is no UK au pair visa for Filipinos, and working on a tourist visa is illegal.
  { id: 'ukOrTouristVisa', concernOn: 'yes', level: 'danger' },
  { id: 'videoCalled', concernOn: 'no', level: 'caution' },
  { id: 'tooGood', concernOn: 'yes', level: 'caution' },
  { id: 'pressured', concernOn: 'yes', level: 'caution' },
  { id: 'contractAuthenticated', concernOn: 'no', level: 'caution' },
];

/**
 * answers: { [questionId]: 'yes' | 'no' | 'unsure' }. 'unsure' counts as a caution
 * for every question, because not knowing is itself a reason to check.
 * Returns { result: 'likely_scam' | 'be_careful' | 'looks_ok' | 'incomplete', concerns: [{ id, level }] }.
 */
export function assessOffer(answers = {}) {
  const concerns = [];
  for (const { id, concernOn, level } of QUESTIONS) {
    const answer = answers[id];
    if (answer === concernOn) concerns.push({ id, level });
    else if (answer === 'unsure') concerns.push({ id, level: 'caution' });
  }

  const answered = QUESTIONS.filter(({ id }) => answers[id]).length;
  let result;
  if (concerns.some((c) => c.level === 'danger')) result = 'likely_scam';
  else if (concerns.length) result = 'be_careful';
  else if (answered < QUESTIONS.length) result = 'incomplete';
  else result = 'looks_ok';

  return { result, concerns };
}
