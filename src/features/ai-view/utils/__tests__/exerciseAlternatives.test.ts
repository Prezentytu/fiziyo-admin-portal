import { describe, expect, it } from 'vitest';

import {
  alternativeReason,
  alternativeSearchTerm,
  findAlternatives,
  hasStrongAlternative,
  isInternalTestExercise,
  requiresSpecializedEquipment,
} from '../exerciseAlternatives';

const SQUAT = { id: 'squat', name: 'Przysiad', mainTags: [{ name: 'Kolano' }], additionalTags: ['Siła'] };
const POOL = [
  SQUAT,
  { id: 'lunge', name: 'Wykrok', mainTags: [{ name: 'kolano' }], additionalTags: ['siła'] },
  { id: 'bridge', name: 'Mostek', mainTags: ['Biodro'], additionalTags: ['Siła'] },
  { id: 'step', name: 'Wejście na stopień', mainTags: ['Kolano'] },
  { id: 'neck', name: 'Retrakcja szyi', mainTags: ['Szyja'] },
];

describe('findAlternatives', () => {
  it('ranks shared main tags above additional ones, case-insensitively', () => {
    expect(findAlternatives(SQUAT, POOL, []).map((exercise) => exercise.id)).toEqual(['lunge', 'step', 'bridge']);
  });

  it('never returns the exercise itself or ones already in the draft', () => {
    expect(findAlternatives(SQUAT, POOL, ['lunge']).map((exercise) => exercise.id)).toEqual(['step', 'bridge']);
  });

  it('returns nothing for an exercise without tags or meaningful clinical terms', () => {
    expect(findAlternatives({ id: 'x', name: 'X' }, POOL, [])).toEqual([]);
  });

  // SPEC-069 / W6: katalog bez tagów nadal znajduje 3 sensowne zamienniki po okolicy anatomicznej i rdzeniach nazwy.
  it('finds 3 sensible alternatives for an untagged exercise by anatomical region and name stems', () => {
    const source = { id: 'src', name: 'Mostek biodrowy z piętą na krześle', mainTags: [], additionalTags: [] };
    const catalog = [
      source,
      { id: 'hip-1', name: 'Unoszenie bioder w leżeniu tyłem', mainTags: [] },
      { id: 'hip-2', name: 'Clamshell — odwodzenie biodra bokiem', mainTags: [] },
      { id: 'hip-3', name: 'Mostek na jednej nodze', mainTags: [] },
      { id: 'neck-1', name: 'Retrakcja szyi przy ścianie', mainTags: [] },
      { id: 'wrist-1', name: 'Zginanie nadgarstka', mainTags: [] },
    ];

    const result = findAlternatives(source, catalog, []);
    expect(result).toHaveLength(3);
    expect(result.map((exercise) => exercise.id)).toEqual(expect.arrayContaining(['hip-1', 'hip-2', 'hip-3']));
    expect(result.map((exercise) => exercise.id)).not.toContain('neck-1');
  });

  it('prefers equipment-compatible and accepted exercises over specialized-equipment or in-review ones', () => {
    const source = { id: 'src', name: 'Mostek biodrowy na krześle', equipment: 'krzesło' };
    const catalog = [
      source,
      {
        id: 'with-band',
        name: 'Mostek biodrowy z gumą oporową',
        equipment: 'guma oporowa miniband',
        scope: 'GLOBAL',
      },
      {
        id: 'pending-review',
        name: 'Mostek biodrowy z podparciem',
        equipment: 'krzesło',
        scope: 'ORGANIZATION',
        status: 'PENDING_REVIEW',
      },
      {
        id: 'verified-bodyweight',
        name: 'Mostek biodrowy obunóż',
        equipment: 'brak',
        scope: 'GLOBAL',
      },
    ];

    const result = findAlternatives(source, catalog, []);
    expect(result.map((exercise) => exercise.id)).toEqual(['verified-bodyweight', 'pending-review', 'with-band']);
  });
});

describe('requiresSpecializedEquipment', () => {
  it('distinguishes household props from specialized rehabilitation gear', () => {
    expect(requiresSpecializedEquipment('krzesło, ściana, poduszka')).toBe(false);
    expect(requiresSpecializedEquipment('mata')).toBe(false);
    expect(requiresSpecializedEquipment('guma miniband')).toBe(true);
    expect(requiresSpecializedEquipment('poduszka sensomotoryczna')).toBe(true);
    expect(requiresSpecializedEquipment('hantle 2 kg')).toBe(true);
  });
});

describe('alternativeSearchTerm', () => {
  it('picks the first tag or anatomical stem and returns null when none exists', () => {
    expect(alternativeSearchTerm(SQUAT)).toBe('kolano');
    expect(alternativeSearchTerm({ id: 'u1', name: 'Mostek biodrowy na jednej nodze' })).toBe('mostek');
    expect(alternativeSearchTerm({ id: 'x', name: 'X' })).toBeNull();
  });

  it('skips technical UUID/id tags and filters E2E exercises + computes reasons (SPEC-075 / H-W3, H-D1)', () => {
    expect(
      alternativeSearchTerm({
        id: 'b1',
        name: 'Mostek biodrowy z gumą',
        mainTags: ['e4b0a3c2-1234-4abc-9def-1234567890ab', 'tag_01'],
      })
    ).toBe('mostek');

    const source = { id: 'hip-src', name: 'Mostek biodrowy na macie', equipment: 'guma oporowa' };
    const e2eNoise = { id: 'e2e-1', name: 'E2E-e4b0a3c2 Cofanie brody w siadzie (biodro)' };
    const good = { id: 'hip-alt', name: 'Odwodzenie biodra w leżeniu bokiem', equipment: 'brak' };
    const neck = { id: 'neck-alt', name: 'Rozciąganie szyi w siadzie' };

    expect(isInternalTestExercise(e2eNoise.name)).toBe(true);
    expect(findAlternatives(source, [e2eNoise, good, neck], []).map((c) => c.id)).toEqual(['hip-alt']);
    expect(alternativeReason(source, good)).toBe('Ta sama okolica');
    expect(hasStrongAlternative(source, [good])).toBe(true);
    expect(hasStrongAlternative(source, [neck])).toBe(false);
  });
});
