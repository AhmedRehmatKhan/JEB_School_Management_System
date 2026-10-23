export type CampusAudience = 'boys' | 'girls' | 'both';
export type CampusTheme = 'mawbc' | 'mingc' | 'group';

export interface CampusIdentity {
  id: string | null;
  code: string;
  label: string;
  name: string;
  audience: CampusAudience;
  theme: CampusTheme;
  tagline: string;
  dressCode: string;
  heroCopy: string;
  loginBadge: string;
}

export const MAWBC: CampusIdentity = {
  id: null,
  code: 'MAWBC',
  label: 'Boys Campus',
  name: 'MAWBC Boys Campus',
  audience: 'boys',
  theme: 'mawbc',
  tagline: 'Character · Discipline · Achievement',
  dressCode: 'Blue shirt · Brown trousers',
  heroCopy: 'A clear view of the boys campus, from roll call to fees.',
  loginBadge: 'Blue shirt · Brown trousers · JEB crest',
};

export const MINGC: CampusIdentity = {
  id: null,
  code: 'MINGC',
  label: 'Girls Campus',
  name: 'MINGC Girls Campus',
  audience: 'girls',
  theme: 'mingc',
  tagline: 'Confidence · Compassion · Excellence',
  dressCode: 'Rose sweater · White shalwar kameez',
  heroCopy: 'A clear view of the girls campus, from roll call to fees.',
  loginBadge: 'Rose sweater · White shalwar kameez · JEB crest',
};

export const JEB_GROUP: CampusIdentity = {
  id: null,
  code: 'JEB',
  label: 'Both campuses',
  name: 'JEB Group',
  audience: 'both',
  theme: 'group',
  tagline: 'One school · Two campuses · One standard',
  dressCode: 'Boys blue/brown · Girls rose/white',
  heroCopy: 'A clear view of both campuses, from roll call to fees.',
  loginBadge: 'Two campuses · One standard',
};

export function resolveCampusIdentity(
  campus: { id?: string | null; code?: string | null; name?: string | null } | null | undefined
): CampusIdentity {
  const code = campus?.code?.toUpperCase();

  if (code === MINGC.code) {
    return { ...MINGC, id: campus?.id ?? null };
  }

  if (code === MAWBC.code) {
    return { ...MAWBC, id: campus?.id ?? null };
  }

  return { ...JEB_GROUP, id: campus?.id ?? null };
}
