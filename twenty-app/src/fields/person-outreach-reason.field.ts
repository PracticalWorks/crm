import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { PERSON_OUTREACH_REASON_FIELD_UNIVERSAL_IDENTIFIER } from '../constants/universal-identifiers';

// The line of the email that is only about this person's company, so a list can be
// read and cut before it is approved.
export default defineField({
  universalIdentifier: PERSON_OUTREACH_REASON_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier,
  type: FieldType.TEXT,
  name: 'outreachReason',
  label: 'Why they are on the list',
  description: "The email's line about this company. Written by frontdesk; read only.",
  icon: 'IconQuote',
});
