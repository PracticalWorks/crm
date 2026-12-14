import { defineView, getFieldUniversalIdentifier, ViewSortDirection, ViewType } from 'twenty-sdk/define';

import {
  APPLICATION_UNIVERSAL_IDENTIFIER,
  OUTREACH_CYCLE_FIELDS,
  OUTREACH_CYCLE_OBJECT_UNIVERSAL_IDENTIFIER,
  VIEWS,
} from '../constants/universal-identifiers';
import { OUTREACH_APPROVALS } from '../lead-record.ts';

const GROUPS = [
  '9bd7b1e3-8274-4315-928d-209cfddec697',
  '6dbdbe30-8d91-4b15-9923-d2fefc22feb0',
  '259ad939-5560-48ae-890d-c4ec4749d605',
] as const;

const NAME_FIELD = getFieldUniversalIdentifier({
  applicationUniversalIdentifier: APPLICATION_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: OUTREACH_CYCLE_OBJECT_UNIVERSAL_IDENTIFIER,
  name: 'name',
});

// Every outreach list on one screen, the ones waiting for a yes first. Approval sits
// beside the name so it is never off the right edge; the rest is how the list is doing.
export default defineView({
  universalIdentifier: VIEWS.outreachLists,
  name: 'Outreach lists',
  objectUniversalIdentifier: OUTREACH_CYCLE_OBJECT_UNIVERSAL_IDENTIFIER,
  type: ViewType.TABLE,
  icon: 'IconMailForward',
  position: 0,
  mainGroupByFieldMetadataUniversalIdentifier: OUTREACH_CYCLE_FIELDS.approval,
  fields: [
    { universalIdentifier: '8ca06d34-0872-4b6b-bf51-fcddc9995ebd', fieldMetadataUniversalIdentifier: NAME_FIELD, position: 0, isVisible: true, size: 240 },
    { universalIdentifier: '8fb583ee-a0d5-4054-a777-9caa6c9a839a', fieldMetadataUniversalIdentifier: OUTREACH_CYCLE_FIELDS.approval, position: 1, isVisible: true, size: 170 },
    { universalIdentifier: 'f60d8e31-2dda-44d8-a064-0ccd289eb9ca', fieldMetadataUniversalIdentifier: OUTREACH_CYCLE_FIELDS.toEmail, position: 2, isVisible: true, size: 100 },
    { universalIdentifier: 'b24094ef-e1b9-4dc0-ab7b-8ecad66e534a', fieldMetadataUniversalIdentifier: OUTREACH_CYCLE_FIELDS.emailed, position: 3, isVisible: true, size: 100 },
    { universalIdentifier: '20748618-acbb-49d6-b475-7cf01cb1e635', fieldMetadataUniversalIdentifier: OUTREACH_CYCLE_FIELDS.replied, position: 4, isVisible: true, size: 100 },
    { universalIdentifier: '673e7238-470a-4c26-9352-fd4f913adaf5', fieldMetadataUniversalIdentifier: OUTREACH_CYCLE_FIELDS.bounced, position: 5, isVisible: true, size: 100 },
    { universalIdentifier: '9e243d8e-0b30-43f9-9039-cf9056543adf', fieldMetadataUniversalIdentifier: OUTREACH_CYCLE_FIELDS.nextSend, position: 6, isVisible: true, size: 130 },
    { universalIdentifier: '36e8f23a-2b75-40b0-bee8-20fe5b969d75', fieldMetadataUniversalIdentifier: OUTREACH_CYCLE_FIELDS.brand, position: 7, isVisible: true, size: 180 },
  ],
  groups: OUTREACH_APPROVALS.map((approval, position) => ({
    universalIdentifier: GROUPS[position] as string,
    fieldValue: approval.value,
    position,
    isVisible: true,
  })),
  sorts: [{ universalIdentifier: 'b8abb46f-2bbe-4709-be6a-ed89923d155a', fieldMetadataUniversalIdentifier: NAME_FIELD, direction: ViewSortDirection.ASC }],
});
