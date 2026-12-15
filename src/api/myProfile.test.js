import { describe, expect, it } from 'vitest';
import { register } from './auth';
import { getMyProfile, publishProfile, saveDraft } from './myProfile';
import { getProfilesByIds } from './profiles';

const signUp = (email, role = 'aupair') => register({ role, firstName: 'A', lastName: 'B', email });

describe('my profile', () => {
  it('writes a draft before the first await, so it survives leaving the page', async () => {
    const user = await signUp('a@example.com');
    const saving = saveDraft({ province: 'Cebu' }, { userId: user.id });
    expect(localStorage.getItem(`apc-profile-draft-${user.id}`)).toContain('Cebu');
    await saving;
  });

  it("never saves one member's draft to another's account", async () => {
    const first = await signUp('a@example.com');
    await signUp('b@example.com');
    await expect(saveDraft({ province: 'Cebu' }, { userId: first.id })).rejects.toMatchObject({ status: 409 });
    expect((await getMyProfile()).draft).toBeNull();
  });

  it("never publishes one member's profile to another's account", async () => {
    const first = await signUp('a@example.com');
    await signUp('b@example.com');
    await expect(publishProfile({ role: 'aupair' }, { userId: first.id })).rejects.toMatchObject({ status: 409 });
  });

  it('leaves edits made while publishing in the draft', async () => {
    const user = await signUp('a@example.com');
    const publishing = publishProfile({ role: 'aupair', province: 'Iloilo' });
    await saveDraft({ province: 'Cebu' }, { userId: user.id });
    await publishing;
    expect((await getMyProfile()).draft.province).toBe('Cebu');
  });

  it.each([['aupair', 'aupairs'], ['family', 'families']])('finds a published %s profile for the shortlist', async (role, type) => {
    await signUp('a@example.com', role);
    const saved = await publishProfile({ role });
    const found = await getProfilesByIds({ [type]: [saved.id] });
    expect(found[type].map((p) => p.id)).toEqual([saved.id]);
  });
});
