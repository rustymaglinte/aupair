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

// A filter's value: unknown ones are applied as browse.js applies them (most match nobody),
// but one Postgres can't take is refused.
const filter = z.string().max(40).refine(storable).optional();
const page = (max) => z.string().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().int().min(1).max(max)).optional();
const paging = { page: page(200), pageSize: page(48) };
const ids = z.array(z.string().max(100)).max(100).default([]);

export const schemas = {
  noQuery: z.strictObject({}),
  browse: {
    aupair: z.strictObject({
      country: filter, region: filter, language: filter, age: filter, experience: filter, kids: filter, available: filter, sort: filter, ...paging,
    }),
    family: z.strictObject({ country: filter, kids: filter, start: filter, sort: filter, ...paging }),
  },
  // Old shortlists hold ids like `ap-001`: those find nothing rather than fail.
  lookup: z.strictObject({ aupairs: ids, families: ids }),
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

// ---- Publishing: strict, from the same lists the builder offers. ----

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
// Characters that don't show, text-direction controls among them: they can make a name look
// blank or like another. Kept: the joiners and variation selectors that scripts and emoji need.
// eslint-disable-next-line no-misleading-character-class -- each is matched on its own, on purpose
const INVISIBLE = /[\p{Default_Ignorable_Code_Point}--[\u200C\u200D\u180B-\u180D\u180F\uFE00-\uFE0F\u{E0100}-\u{E01EF}]]/v;
const VISIBLE = /[[\p{L}\p{N}]--\p{Default_Ignorable_Code_Point}]/v;
// The flags of Scotland, England and Wales are a black flag, tag characters and a cancel tag:
// tags are allowed there only.
const TAG_FLAG = /\u{1F3F4}[\u{E0020}-\u{E007E}]+\u{E007F}/gu;
const clean = (value) => storable(value) && !INVISIBLE.test(value.replace(TAG_FLAG, ''));

/** One line of text: trimmed, NFC, with a letter or digit, and no control or invisible characters. */
const line = (max) => z.string().max(max * 2).transform((value) => value.normalize('NFC').trim())
  .pipe(z.string().min(1).max(max).refine((value) => clean(value) && !/\p{Cc}/u.test(value) && VISIBLE.test(value)));

/** The bio: as `line`, except that it may have line breaks. */
// Zero-width spaces come with text pasted from the web and mean nothing: they are removed.
const bio = z.string().max(8000)
  .transform((value) => value.replaceAll('\r\n', '\n').replace(/[\u200B\uFEFF]/g, '').normalize('NFC').trim())
  .pipe(z.string().min(1).max(2000).refine((value) => clean(value) && !/[^\P{Cc}\n]/u.test(value)));

/** A whole number, also written as a string (form fields are strings). */
const whole = (min, max) => z.union([z.number(), z.string().regex(/^\s*\d{1,6}\s*$/)])
  .transform(Number).pipe(z.number().int().min(min).max(max));

/** Codes from a list, at least `min`, with no repeats. */
const oneOf = (list, { min = 0, max = list.length } = {}) => z.array(z.enum(list)).min(min).max(max)
  .refine((values) => new Set(values).size === values.length);

const slug = z.string().regex(/^[a-z][a-z-]{0,39}$/);
const publishIgnored = Object.fromEntries([...IGNORED, 'joined', 'publishedAt', 'restricted']
  .map((key) => [key, z.unknown().optional()]));

export function publishSchema(role, lists) {
  if (role === 'aupair') {
    return z.strictObject({
      ...publishIgnored,
      age: whole(0, 200),
      region: z.enum(lists.regions),
      province: line(80),
      languages: oneOf(lists.auPairLanguages, { min: 1 }),
      experienceYears: whole(0, 20),
      ageGroups: oneOf(lists.kidGroups, { min: 1 }),
      skills: oneOf(lists.skills),
      education: z.enum(lists.education),
      availableFrom: z.string().regex(MONTH),
      durationMonths: whole(1, 24),
      preferredCountries: z.array(slug).min(1).max(20).refine((values) => new Set(values).size === values.length),
      bio,
      bioLang: z.enum(['en', 'fil']),
    });
  }
  return z.strictObject({
    ...publishIgnored,
    name: line(100),
    country: slug,
    area: z.union([z.literal(''), z.null(), z.string().regex(/^[a-z][a-z0-9-]{0,39}$/)]).optional()
      .transform((value) => value || null),
    city: line(80),
    childrenAges: z.array(whole(0, 17)).min(1).max(12),
    languages: oneOf(lists.familyLanguages, { min: 1 }),
    lookingFor: oneOf(lists.skills),
    pocketMoney: z.strictObject({
      amount: z.union([z.number(), z.string().regex(/^\s*\d{1,8}(\.\d{1,2})?\s*$/)]).transform(Number)
        .pipe(z.number().positive().max(99999999.99).refine((n) => Math.round(n * 100) === n * 100)),
      currency: z.string().regex(/^[A-Z]{3}$/),
      period: z.enum(['month', 'week']),
    }),
    hoursPerWeek: z.union([z.number(), z.string().regex(/^\s*\d{1,2}(\.\d)?\s*$/)]).transform(Number)
      .pipe(z.number().positive().max(80).refine((n) => Math.round(n * 10) === n * 10)),
    startDate: z.string().regex(MONTH),
    durationMonths: whole(1, 24),
    pets: z.boolean(),
    bio,
    bioLang: z.enum(['en', 'fil']),
  });
}
