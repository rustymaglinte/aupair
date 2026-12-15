import { sql } from 'kysely';
import { draftOut, ownOut } from './present.js';
import { ownProfile } from './queries.js';

export function createProfilesService({ db }) {
  return {
    async getMine(user) {
      const role = user.accountType;
      const [draft, published] = await Promise.all([
        db.selectFrom('profile_draft').select('data').where('user_id', '=', user.id).executeTakeFirst(),
        ownProfile(db, role, user.id),
      ]);
      return {
        draft: draft ? draftOut(draft.data, user) : null,
        published: published ? ownOut(role, published, user) : null,
      };
    },

    /**
     * Saves are sent in order but may arrive out of it: one from the same editor (a page load)
     * with a lower or equal `seq` is ignored. Another editor (tab or device) wins by arriving last.
     */
    async saveDraft(user, data, editor) {
      await sql`
        insert into profile_draft as d (user_id, data, editor_id, editor_seq)
        values (${user.id}, ${JSON.stringify(data)}::jsonb, ${editor.id}, ${editor.seq})
        on conflict (user_id) do update
          set data = excluded.data, editor_id = excluded.editor_id,
              editor_seq = excluded.editor_seq, updated_at = now()
          where d.editor_id is distinct from excluded.editor_id or d.editor_seq < excluded.editor_seq
      `.execute(db);
    },
  };
}
