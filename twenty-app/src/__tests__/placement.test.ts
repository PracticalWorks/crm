import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';
import { describe, expect, it } from 'vitest';

import { PLACEMENT_STAGES } from '../lead-record.ts';
import {
  COMPANY_PLACEMENTS_FIELD_UNIVERSAL_IDENTIFIER,
  PERSON_PLACEMENTS_FIELD_UNIVERSAL_IDENTIFIER,
  PLACEMENT_FIELDS,
  PLACEMENT_OBJECT_UNIVERSAL_IDENTIFIER,
  VIEWS,
} from '../constants/universal-identifiers';
import placement from '../objects/placement.object';
import personPlacements from '../fields/person-placements.field';
import companyPlacements from '../fields/company-placements.field';
import placementsView from '../views/placements.view';

// defineObject / defineField / defineView return their manifest as `config` (or as-is on older SDKs).
const manifest = (d: unknown): any => (d as any)?.config ?? d;
const PERSON = STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier;
const COMPANY = STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.company.universalIdentifier;
const OPPORTUNITY = STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.opportunity.universalIdentifier;
const object = manifest(placement);
const field = (name: string) => object.fields.find((f: { name: string }) => f.name === name);

describe('the Placement object', () => {
  it('is its own object under a stable identifier, never a field on Opportunity', () => {
    expect(object).toMatchObject({ universalIdentifier: PLACEMENT_OBJECT_UNIVERSAL_IDENTIFIER, nameSingular: 'placement', namePlural: 'placements' });
    for (const f of object.fields) expect(f.relationTargetObjectMetadataUniversalIdentifier).not.toBe(OPPORTUNITY);
  });

  it('has its own five stages, in order: pitched, replied, agreed, live, declined', () => {
    expect(PLACEMENT_STAGES.map((s) => s.value)).toEqual(['PITCHED', 'REPLIED', 'AGREED', 'LIVE', 'DECLINED']);
    expect(field('placementStage')).toMatchObject({ universalIdentifier: PLACEMENT_FIELDS.placementStage, type: 'SELECT', label: 'Stage' });
    expect(field('placementStage').options.map((o: { value: string }) => o.value)).toEqual(PLACEMENT_STAGES.map((s) => s.value));
  });

  it('shares no stage value with the lead pipeline, so no stage reads as both', async () => {
    const { LEAD_STAGES } = await import('../lead-record.ts');
    const lead = new Set<string>(Object.values(LEAD_STAGES));
    for (const s of PLACEMENT_STAGES) expect(lead.has(s.value)).toBe(false);
    expect(field('stage')).toBeUndefined();
  });

  it('records the page it asks to be named on and, once live, where we are named', () => {
    expect(object.fields.map((f: { name: string; type: string; universalIdentifier: string }) => [f.name, String(f.type), f.universalIdentifier])).toEqual(
      expect.arrayContaining([
        ['targetPage', 'LINKS', PLACEMENT_FIELDS.targetPage],
        ['livePage', 'LINKS', PLACEMENT_FIELDS.livePage],
        ['sequenceKey', 'TEXT', PLACEMENT_FIELDS.sequenceKey],
      ]),
    );
  });

  it('belongs to a Person and a Company, each listing its placements, and is kept when either is deleted', () => {
    for (const [name, target, reverse, def] of [
      ['person', PERSON, PERSON_PLACEMENTS_FIELD_UNIVERSAL_IDENTIFIER, personPlacements],
      ['company', COMPANY, COMPANY_PLACEMENTS_FIELD_UNIVERSAL_IDENTIFIER, companyPlacements],
    ] as const) {
      expect(field(name)).toMatchObject({
        universalIdentifier: PLACEMENT_FIELDS[name],
        type: 'RELATION',
        relationTargetObjectMetadataUniversalIdentifier: target,
        relationTargetFieldMetadataUniversalIdentifier: reverse,
        universalSettings: { relationType: 'MANY_TO_ONE', onDelete: 'SET_NULL', joinColumnName: `${name}Id` },
      });
      expect(manifest(def)).toMatchObject({
        universalIdentifier: reverse,
        objectUniversalIdentifier: target,
        type: 'RELATION',
        name: 'placements',
        relationTargetObjectMetadataUniversalIdentifier: PLACEMENT_OBJECT_UNIVERSAL_IDENTIFIER,
        relationTargetFieldMetadataUniversalIdentifier: PLACEMENT_FIELDS[name],
        universalSettings: { relationType: 'ONE_TO_MANY' },
      });
    }
  });
});

describe('the Placements board', () => {
  const view = manifest(placementsView);

  it('is a kanban on the Placement object, one column per placement stage in order', () => {
    expect(view).toMatchObject({
      universalIdentifier: VIEWS.placements,
      objectUniversalIdentifier: PLACEMENT_OBJECT_UNIVERSAL_IDENTIFIER,
      type: 'KANBAN',
      mainGroupByFieldMetadataUniversalIdentifier: PLACEMENT_FIELDS.placementStage,
    });
    expect(view.groups.map((g: { fieldValue: string }) => g.fieldValue)).toEqual(PLACEMENT_STAGES.map((s) => s.value));
  });

  it('is the only view on Placement, and no lead view groups or filters by a placement field', () => {
    const dir = join(__dirname, '..', 'views');
    const placementIds = Object.values(PLACEMENT_FIELDS) as string[];
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.view.ts') && f !== 'placements.view.ts')) {
      const src = readFileSync(join(dir, file), 'utf8');
      expect(src).not.toContain('PLACEMENT_');
      for (const id of placementIds) expect(src).not.toContain(id);
    }
  });
});
