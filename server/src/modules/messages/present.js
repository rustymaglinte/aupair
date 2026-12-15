/**
 * The only functions that turn conversation rows into responses. A user id never leaves
 * the server: the other member is named by their public profile id, or null.
 */
const initial = (name) => ([...(name ?? '')][0] ?? '').toUpperCase();

/** A member's public name: a family's published name, otherwise first name and initial. */
export const publicName = ({ firstName, lastName, role, familyName }) =>
  (role === 'family' && familyName ? familyName : `${firstName} ${initial(lastName)}.`);

/** Who the conversation is with, as the profile rules name them. Deleted: no name at all. */
function withWhom(row) {
  if (!row.other_id) return { id: null, name: null, role: null };
  // Blocked by them: shown as if they were suspended, so the block isn't announced.
  const visible = row.other_verified && !row.other_suspended_at && !row.blocked_me;
  const profileId = row.other_role === 'family' ? row.other_family_id : row.other_aupair_id;
  const name = publicName({
    firstName: row.other_first_name, lastName: row.other_last_name, role: row.other_role, familyName: row.other_family_name,
  });
  return { id: visible ? profileId ?? null : null, name, role: row.other_role };
}

export const messageOut = (row, me) => ({
  id: String(row.id),
  from: row.sender_id === me ? 'me' : 'them',
  text: row.body,
  erased: Boolean(row.erased_at),
  at: new Date(row.created_at).toISOString(),
  risks: row.risks,
});

/** `messages` are rows, newest first: they are shown oldest first. */
export function conversationOut(row, messages, me, { olderCursor } = {}) {
  const other = withWhom(row);
  const canSend = Boolean(row.other_id) && row.other_verified && !row.other_suspended_at && !row.blocked_by_me && !row.blocked_me;
  return {
    id: row.id,
    isSample: false,
    with: other,
    unread: row.unread,
    createdAt: new Date(row.created_at).toISOString(),
    blockedByMe: row.blocked_by_me,
    canSend,
    risks: row.risks,
    messages: [...messages].reverse().map((message) => messageOut(message, me)),
    ...(olderCursor && { olderCursor }),
  };
}
