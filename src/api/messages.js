/**
 * Messages for the signed-in member, saved in this browser (demo).
 * New accounts get two sample conversations so the inbox isn't empty,
 * including a suspicious one that shows the safety warning.
 * Replies are not simulated: sent messages just appear in the thread.
 */
import { getCurrentUser } from './auth';
import { ApiError, mockRequest } from './client';

const key = (userId) => `apc-messages-${userId}`;
const read = (k) => {
  try { return JSON.parse(localStorage.getItem(k)); } catch { return null; }
};
const write = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* not critical */ }
};

const daysAgo = (days, hour = 10) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 15, 0, 0);
  return d.toISOString();
};

/** Sample conversations for a new account. Text is fictional. */
export function sampleConversations(role) {
  if (role === 'family') {
    return [
      {
        id: 'c-maria', isSample: true, with: { id: 'ap-001', name: 'Maria S.', role: 'aupair' }, unread: 0,
        messages: [
          { id: 'm1', from: 'me', text: "Hi Maria, we'd love to tell you more about our family. Are you free for a video call?", at: daysAgo(3, 9) },
          { id: 'm2', from: 'them', text: "Hello! Thank you for writing. I'd love a video call. Saturday morning works for me.", at: daysAgo(2, 18) },
        ],
      },
      {
        id: 'c-jasmine', isSample: true, with: { id: 'ap-005', name: 'Jasmine D.', role: 'aupair' }, unread: 1,
        messages: [
          { id: 'm1', from: 'them', text: 'Hi! I saw your profile. Is the position still open for next spring?', at: daysAgo(1, 7) },
        ],
      },
    ];
  }
  return [
    {
      id: 'c-jensen', isSample: true, with: { id: 'fam-jensen', name: 'The Jensen family', role: 'family' }, unread: 1,
      messages: [
        { id: 'm1', from: 'them', text: 'Hi! We loved your profile. Would you like to have a video call this weekend so the kids can meet you?', at: daysAgo(1, 20) },
      ],
    },
    {
      id: 'c-recruiter', isSample: true, with: { id: null, name: 'Mr. Daniel (agent)', role: 'unknown' }, unread: 1,
      messages: [
        { id: 'm1', from: 'them', text: 'Hello Dear Au Pair, I have a family in London waiting for you. Salary is very high.', at: daysAgo(2, 23) },
        { id: 'm2', from: 'them', text: 'To secure your slot please pay the processing fee of ₱15,000 via GCash today. Text me on WhatsApp.', at: daysAgo(2, 23) },
      ],
    },
  ];
}

const load = () => {
  const user = getCurrentUser();
  if (!user) throw new ApiError('Not signed in', 401);
  let list = read(key(user.id));
  if (!Array.isArray(list)) {
    list = sampleConversations(user.role);
    write(key(user.id), list);
  }
  return { user, list };
};

const lastAt = (c) => c.messages[c.messages.length - 1]?.at ?? '';

/** Conversations, most recent first. */
export const getConversations = (options) =>
  mockRequest(() => [...load().list].sort((a, b) => lastAt(b).localeCompare(lastAt(a))), options);

/** One conversation; opening it marks it read. */
export const getConversation = (id, options) => mockRequest(() => {
  const { user, list } = load();
  const conversation = list.find((c) => c.id === id);
  if (!conversation) return undefined;
  if (conversation.unread) write(key(user.id), list.map((c) => (c.id === id ? { ...c, unread: 0 } : c)));
  return { ...conversation, unread: 0 };
}, options);

export const sendMessage = (id, text, options) => mockRequest(() => {
  const { user, list } = load();
  const conversation = list.find((c) => c.id === id);
  if (!conversation) throw new ApiError('Not found', 404);
  const message = { id: `m${Date.now()}`, from: 'me', text: text.trim(), at: new Date().toISOString() };
  write(key(user.id), list.map((c) => (c.id === id ? { ...c, messages: [...c.messages, message] } : c)));
  return message;
}, options);

/** Total unread messages (synchronous, for badges). */
export function unreadCount() {
  try {
    return load().list.reduce((sum, c) => sum + (c.unread || 0), 0);
  } catch {
    return 0;
  }
}
