import {
  AggregateOperations,
  defineView,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
  ViewFilterOperand,
  ViewType,
} from 'twenty-sdk/define';

import { PERSON_BRAND_FIELD_UNIVERSAL_IDENTIFIER, PERSON_OUTREACH_FIELDS, VIEWS } from '../constants/universal-identifiers';

const PERSON = STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person;

// Everyone outreach has reached, one column per Brand record. Brands are rows seeded
// at run time (frontdesk), so the columns follow the roster with no schema change.
export default defineView({
  universalIdentifier: VIEWS.outreachByBrand,
  name: 'Outreach by brand',
  objectUniversalIdentifier: PERSON.universalIdentifier,
  type: ViewType.KANBAN,
  icon: 'IconBuildingStore',
  position: 2,
  mainGroupByFieldMetadataUniversalIdentifier: PERSON_BRAND_FIELD_UNIVERSAL_IDENTIFIER,
  kanbanAggregateOperation: AggregateOperations.COUNT,
  fields: [
    { universalIdentifier: '2be41f06-e465-42e1-bc25-c3bc37ba734c', fieldMetadataUniversalIdentifier: PERSON.fields.name.universalIdentifier, position: 0, isVisible: true },
    { universalIdentifier: 'c85bf19c-4f2f-48c4-b447-19a37fd96f9b', fieldMetadataUniversalIdentifier: PERSON.fields.company.universalIdentifier, position: 1, isVisible: true },
    { universalIdentifier: 'c47ca15e-7516-4032-aabc-5b8257badb81', fieldMetadataUniversalIdentifier: PERSON_OUTREACH_FIELDS.outreachSequence, position: 2, isVisible: true },
    { universalIdentifier: '25d27d06-db74-4512-8f9f-4a1cf8a4356d', fieldMetadataUniversalIdentifier: PERSON_OUTREACH_FIELDS.outreachState, position: 3, isVisible: true },
  ],
  filters: [
    {
      universalIdentifier: '5a75ba17-6952-4c1f-8a92-aaa7ca4854a9',
      fieldMetadataUniversalIdentifier: PERSON_OUTREACH_FIELDS.outreachSequence,
      operand: ViewFilterOperand.IS_NOT_EMPTY,
      value: '',
    },
  ],
});
