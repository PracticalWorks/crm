import { STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';
import { describe, expect, it } from 'vitest';

import { OUTREACH_APPROVALS, OUTREACH_CYCLE_VERDICTS } from '../lead-record.ts';
import {
  BRAND_FIELDS,
  BRAND_OBJECT_UNIVERSAL_IDENTIFIER,
  OPPORTUNITY_FIELDS,
  OUTREACH_CYCLE_FIELDS,
  OUTREACH_CYCLE_OBJECT_UNIVERSAL_IDENTIFIER,
  PERSON_OUTREACH_CYCLE_FIELD_UNIVERSAL_IDENTIFIER,
  VIEWS,
} from '../constants/universal-identifiers';
import brand from '../objects/brand.object';
import cycle from '../objects/outreach-cycle.object';
import personCycle from '../fields/person-outreach-cycle.field';
import opportunityCycle from '../fields/opportunity-outreach-cycle.field';
import menuItem from '../navigation/outreach-lists.navigation-menu-item';
import listsView from '../views/outreach-lists.view';

// defineObject / defineField return their manifest as `config` (or as-is on older SDKs).
const manifest = (d: unknown): any => (d as any)?.config ?? d;
const PERSON = STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier;
const OPPORTUNITY = STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.opportunity.universalIdentifier;
const object = manifest(cycle);
const field = (name: string) => object.fields.find((f: { name: string }) => f.name === name);

describe('the Outreach cycle object', () => {
  it('is its own object under a stable identifier', () => {
    expect(object).toMatchObject({ universalIdentifier: OUTREACH_CYCLE_OBJECT_UNIVERSAL_IDENTIFIER, nameSingular: 'outreachCycle', namePlural: 'outreachCycles' });
  });

  it('carries the audience, hook, ask, dates, keep-or-kill verdict and sequence key', () => {
    expect(object.fields.map((f: { name: string; type: string; universalIdentifier: string }) => [f.name, String(f.type), f.universalIdentifier])).toEqual(
      expect.arrayContaining([
        ['audience', 'TEXT', OUTREACH_CYCLE_FIELDS.audience],
        ['hook', 'TEXT', OUTREACH_CYCLE_FIELDS.hook],
        ['ask', 'TEXT', OUTREACH_CYCLE_FIELDS.ask],
        ['startDate', 'DATE', OUTREACH_CYCLE_FIELDS.startDate],
        ['endDate', 'DATE', OUTREACH_CYCLE_FIELDS.endDate],
        ['verdict', 'SELECT', OUTREACH_CYCLE_FIELDS.verdict],
        ['sequenceKey', 'TEXT', OUTREACH_CYCLE_FIELDS.sequenceKey],
      ]),
    );
    expect(field('verdict').options.map((o: { value: string }) => o.value)).toEqual(OUTREACH_CYCLE_VERDICTS.map((o) => o.value));
    expect(OUTREACH_CYCLE_VERDICTS.map((o) => o.value)).toEqual(['KEEP', 'KILL']);
  });

  it('shows the emails beside the approval a person sets', () => {
    expect(field('approval')).toMatchObject({ universalIdentifier: OUTREACH_CYCLE_FIELDS.approval, type: 'SELECT' });
    expect(field('approval').options.map((o: { value: string }) => o.value)).toEqual(['WAITING', 'APPROVED', 'ON_HOLD']);
    expect(OUTREACH_APPROVALS.map((o) => o.value)).toEqual(['WAITING', 'APPROVED', 'ON_HOLD']);
    expect(field('firstEmail')).toMatchObject({ universalIdentifier: OUTREACH_CYCLE_FIELDS.firstEmail, type: 'TEXT' });
    expect(field('followUps')).toMatchObject({ universalIdentifier: OUTREACH_CYCLE_FIELDS.followUps, type: 'TEXT' });
  });

  it('belongs to a Brand, and the Brand lists its cycles', () => {
    expect(field('brand')).toMatchObject({
      universalIdentifier: OUTREACH_CYCLE_FIELDS.brand,
      type: 'RELATION',
      relationTargetObjectMetadataUniversalIdentifier: BRAND_OBJECT_UNIVERSAL_IDENTIFIER,
      relationTargetFieldMetadataUniversalIdentifier: BRAND_FIELDS.outreachCycles,
      universalSettings: { relationType: 'MANY_TO_ONE', onDelete: 'SET_NULL', joinColumnName: 'brandId' },
    });
    expect(manifest(brand).fields.find((f: { name: string }) => f.name === 'outreachCycles')).toMatchObject({
      universalIdentifier: BRAND_FIELDS.outreachCycles,
      type: 'RELATION',
      relationTargetObjectMetadataUniversalIdentifier: OUTREACH_CYCLE_OBJECT_UNIVERSAL_IDENTIFIER,
      relationTargetFieldMetadataUniversalIdentifier: OUTREACH_CYCLE_FIELDS.brand,
      universalSettings: { relationType: 'ONE_TO_MANY' },
    });
  });
});

describe('the Outreach lists screen', () => {
  const view = manifest(listsView);

  it('is what people read, while the API names stay', () => {
    expect(object).toMatchObject({ labelSingular: 'Outreach list', labelPlural: 'Outreach lists', nameSingular: 'outreachCycle', namePlural: 'outreachCycles' });
  });

  it('holds how each list is doing', () => {
    expect(['toEmail', 'emailed', 'replied', 'bounced', 'nextSend'].map((n) => [n, field(n)?.type, field(n)?.universalIdentifier])).toEqual([
      ['toEmail', 'NUMBER', OUTREACH_CYCLE_FIELDS.toEmail],
      ['emailed', 'NUMBER', OUTREACH_CYCLE_FIELDS.emailed],
      ['replied', 'NUMBER', OUTREACH_CYCLE_FIELDS.replied],
      ['bounced', 'NUMBER', OUTREACH_CYCLE_FIELDS.bounced],
      ['nextSend', 'DATE', OUTREACH_CYCLE_FIELDS.nextSend],
    ]);
  });

  it('groups the lists by approval, the ones waiting for a yes first', () => {
    expect(view).toMatchObject({ type: 'TABLE', objectUniversalIdentifier: OUTREACH_CYCLE_OBJECT_UNIVERSAL_IDENTIFIER, mainGroupByFieldMetadataUniversalIdentifier: OUTREACH_CYCLE_FIELDS.approval });
    expect(view.groups.map((g: { fieldValue: string }) => g.fieldValue)).toEqual(['WAITING', 'APPROVED', 'ON_HOLD']);
  });

  it('shows approval right after the name, then the counts, the next send and the brand', () => {
    const f = OUTREACH_CYCLE_FIELDS;
    const columns = view.fields.map((c: { fieldMetadataUniversalIdentifier: string }) => c.fieldMetadataUniversalIdentifier);
    expect(columns.slice(1)).toEqual([f.approval, f.toEmail, f.emailed, f.replied, f.bounced, f.nextSend, f.brand]);
    // The id Twenty derives for this object's own name field.
    expect(columns[0]).toBe('6b896429-95da-5902-bf57-0182787defc5');
  });

  it('opens from the first item in the menu', () => {
    expect(manifest(menuItem)).toMatchObject({ name: 'Outreach lists', type: 'VIEW', position: 0, viewUniversalIdentifier: VIEWS.outreachLists });
  });
});

describe('the cycle to Person relation: its enrolled People', () => {
  it('lists the People on the cycle', () => {
    expect(field('people')).toMatchObject({
      universalIdentifier: OUTREACH_CYCLE_FIELDS.people,
      type: 'RELATION',
      relationTargetObjectMetadataUniversalIdentifier: PERSON,
      relationTargetFieldMetadataUniversalIdentifier: PERSON_OUTREACH_CYCLE_FIELD_UNIVERSAL_IDENTIFIER,
      universalSettings: { relationType: 'ONE_TO_MANY' },
    });
  });

  it('names the cycle on each Person, and clears it when the cycle is deleted', () => {
    expect(manifest(personCycle)).toMatchObject({
      universalIdentifier: PERSON_OUTREACH_CYCLE_FIELD_UNIVERSAL_IDENTIFIER,
      objectUniversalIdentifier: PERSON,
      type: 'RELATION',
      name: 'outreachCycle',
      relationTargetObjectMetadataUniversalIdentifier: OUTREACH_CYCLE_OBJECT_UNIVERSAL_IDENTIFIER,
      relationTargetFieldMetadataUniversalIdentifier: OUTREACH_CYCLE_FIELDS.people,
      universalSettings: { relationType: 'MANY_TO_ONE', onDelete: 'SET_NULL', joinColumnName: 'outreachCycleId' },
    });
  });
});

describe('the cycle to Opportunity relation: its positive replies and calls booked', () => {
  it('lists the Opportunities the cycle opened', () => {
    expect(field('opportunities')).toMatchObject({
      universalIdentifier: OUTREACH_CYCLE_FIELDS.opportunities,
      type: 'RELATION',
      relationTargetObjectMetadataUniversalIdentifier: OPPORTUNITY,
      relationTargetFieldMetadataUniversalIdentifier: OPPORTUNITY_FIELDS.outreachCycle,
      universalSettings: { relationType: 'ONE_TO_MANY' },
    });
  });

  it('names the cycle on each Opportunity, and clears it when the cycle is deleted', () => {
    expect(manifest(opportunityCycle)).toMatchObject({
      universalIdentifier: OPPORTUNITY_FIELDS.outreachCycle,
      objectUniversalIdentifier: OPPORTUNITY,
      type: 'RELATION',
      name: 'outreachCycle',
      relationTargetObjectMetadataUniversalIdentifier: OUTREACH_CYCLE_OBJECT_UNIVERSAL_IDENTIFIER,
      relationTargetFieldMetadataUniversalIdentifier: OUTREACH_CYCLE_FIELDS.opportunities,
      universalSettings: { relationType: 'MANY_TO_ONE', onDelete: 'SET_NULL', joinColumnName: 'outreachCycleId' },
    });
  });
});
