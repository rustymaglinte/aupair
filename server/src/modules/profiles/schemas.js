import { emptyAuPair, emptyFamily } from '@aupair/shared/profileModel';
import { z } from 'zod';

// Postgres can't store NUL, nor half of a surrogate pair.
const storable = (value) => !value.includes('\u0000') && !/\p{Cs}/u.test(value);
const text = (max) => z.string().max(max).refine(storable);
// While typing, a number field may hold a string.
const numberish = z.union([z.number().finite(), text(12)]);
const codes = z.array(text(40)).max(20);

/*
 * A draft is incomplete by nature: only its keys and rough types are checked, and what
 * the account decides (role, names) or nobody may set (id, sample flag) is dropped.
 */
const IGNORED = ['role', 'id', 'firstName', 'lastInitial', 'isSample', 'updatedAt', 'hasVideo', 'isOwn'];
const ignored = Object.fromEntries(IGNORED.map((key) => [key, z.unknown().optional()]));

const draftFields = {
  aupair: {
    age: numberish,
    region: text(40),
    province: text(200),
    languages: codes,
    experienceYears: numberish,
    ageGroups: codes,
    skills: codes,
    education: text(40),
    availableFrom: text(20),
    durationMonths: numberish,
    preferredCountries: codes,
    bio: text(4000),
    bioLang: text(10),
  },
  family: {
    name: text(200),
    country: text(40),
    area: text(40).nullable(),
    city: text(200),
    childrenAges: z.array(numberish).max(12),
    languages: codes,
    lookingFor: codes,
    pocketMoney: z.strictObject({ amount: numberish, currency: text(10), period: text(10) }).partial(),
    hoursPerWeek: numberish,
    startDate: text(20),
    durationMonths: numberish,
    pets: z.boolean(),
    bio: text(4000),
    bioLang: text(10),
  },
};

// Every key the builder's empty shapes have, and nothing else.
for (const [role, empty] of [['aupair', emptyAuPair()], ['family', emptyFamily()]]) {
  const missing = Object.keys(empty).filter((key) => !draftFields[role][key] && !IGNORED.includes(key));
  if (missing.length) throw new Error(`Draft fields not checked for ${role}: ${missing.join(', ')}`);
}

const editor = z.strictObject({ id: z.uuid(), seq: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER) });

export const schemas = {
  noQuery: z.strictObject({}),
  saveDraft: (role) => z.strictObject({
    draft: z.strictObject({ ...draftFields[role], ...ignored }).partial(),
    editor,
  }),
};

/** What is stored of a draft: the checked fields only. */
export function storedDraft(draft) {
  const kept = { ...draft };
  for (const key of IGNORED) delete kept[key];
  return kept;
}
