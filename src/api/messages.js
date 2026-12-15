/**
 * Messages for the signed-in member, saved in this browser (demo).
 * New accounts get two sample conversations so the inbox isn't empty,
 * including a suspicious one that shows the safety warning.
 * Replies are not simulated: sent messages just appear in the thread.
 */
import { ApiError, mockRequest } from './client';
import { requireUser } from './demoSession';
import { readPublishedOwnProfile } from './myProfile';
import { readStored as read, writeStored as write } from '../utils/storage';

const key = (userId) => `apc-messages-${userId}`;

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

const load = (expectedId) => {
  const user = requireUser(expectedId);
  let list = read(key(user.id));
  if (!Array.isArray(list)) {
    list = sampleConversations(user.role);
    write(key(user.id), list);
  }
  return { user, list };
};

const lastAt = (c) => c.messages[c.messages.length - 1]?.at ?? c.createdAt ?? '';
const newId = (prefix) => `${prefix}${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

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

export const sendMessage = (id, text, { userId, ...options } = {}) => mockRequest(() => {
  const { user, list } = load(userId);
  const conversation = list.find((c) => c.id === id);
  if (!conversation) throw new ApiError('Not found', 404);
  const message = { id: newId('m'), from: 'me', text: text.trim(), at: new Date().toISOString() };
  write(key(user.id), list.map((c) => (c.id === id ? { ...c, messages: [...c.messages, message] } : c)));
  return message;
}, options);

/** The conversation with a member, created empty if there isn't one yet. */
export const startConversation = ({ id, role }, { userId, ...options } = {}) => mockRequest(async () => {
  requireUser(userId);
  if (readPublishedOwnProfile()?.id === id) throw new ApiError("You can't message yourself", 400);
  const people = role === 'family'
    ? (await import('../data/families')).families
    : (await import('../data/auPairs')).auPairs;
  const person = people.find((p) => p.id === id);
  if (!person) return undefined;

  const { user, list } = load(userId);
  const existing = list.find((c) => c.with.id === id);
  if (existing) return existing;

  const conversation = {
    id: newId('c-'),
    isSample: person.isSample !== false,
    with: { id, role, name: role === 'family' ? person.name : `${person.firstName} ${person.lastInitial}.` },
    unread: 0,
    createdAt: new Date().toISOString(),
    messages: [],
  };
  write(key(user.id), [...list, conversation]);
  return conversation;
}, options);

/** Resolves with the total of unread messages. */
export const getUnreadCount = (options) =>
  mockRequest(() => load().list.reduce((sum, c) => sum + (c.unread || 0), 0), options);
