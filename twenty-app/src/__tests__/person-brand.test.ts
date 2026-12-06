import { STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';
import { describe, expect, it } from 'vitest';

import {
  BRAND_FIELDS,
  BRAND_OBJECT_UNIVERSAL_IDENTIFIER,
  PERSON_BRAND_FIELD_UNIVERSAL_IDENTIFIER,
  VIEWS,
} from '../constants/universal-identifiers';
import brand from '../objects/brand.object';
import personBrand from '../fields/person-brand.field';
import outreach from '../views/outreach.view';
import outreachByBrand from '../views/outreach-by-brand.view';

// defineObject / defineField / defineView return their manifest as `config` (or as-is on older SDKs).
const manifest = (d: unknown): any => (d as any)?.config ?? d;
const PERSON = STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier;

describe('a Person belongs to a Brand (HOMEINFRA-901)', () => {
  it('Person.brand is a many-to-one to Brand, and Brand lists its People', () => {
    expect(manifest(personBrand)).toMatchObject({
      universalIdentifier: PERSON_BRAND_FIELD_UNIVERSAL_IDENTIFIER,
      objectUniversalIdentifier: PERSON,
      name: 'brand',
      relationTargetObjectMetadataUniversalIdentifier: BRAND_OBJECT_UNIVERSAL_IDENTIFIER,
      relationTargetFieldMetadataUniversalIdentifier: BRAND_FIELDS.people,
      universalSettings: { relationType: 'MANY_TO_ONE', onDelete: 'SET_NULL', joinColumnName: 'brandId' },
    });
    expect(manifest(brand).fields.find((f: { name: string }) => f.name === 'people')).toMatchObject({
      universalIdentifier: BRAND_FIELDS.people,
      relationTargetObjectMetadataUniversalIdentifier: PERSON,
      relationTargetFieldMetadataUniversalIdentifier: PERSON_BRAND_FIELD_UNIVERSAL_IDENTIFIER,
      universalSettings: { relationType: 'ONE_TO_MANY' },
    });
  });

  it('the Outreach view shows the Brand beside the Company, and a board groups outreach People by Brand', () => {
    const cols = manifest(outreach).fields.map((f: { fieldMetadataUniversalIdentifier: string; position: number }) => [f.position, f.fieldMetadataUniversalIdentifier]);
    expect(cols).toContainEqual([3, PERSON_BRAND_FIELD_UNIVERSAL_IDENTIFIER]);
    expect(new Set(cols.map((c: [number, string]) => c[0])).size).toBe(cols.length);
    expect(manifest(outreachByBrand)).toMatchObject({
      universalIdentifier: VIEWS.outreachByBrand,
      objectUniversalIdentifier: PERSON,
      type: 'KANBAN',
      mainGroupByFieldMetadataUniversalIdentifier: PERSON_BRAND_FIELD_UNIVERSAL_IDENTIFIER,
    });
  });
});
