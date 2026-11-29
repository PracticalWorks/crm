import { defineField, FieldType, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import {
  PERSON_PLACEMENTS_FIELD_UNIVERSAL_IDENTIFIER,
  PLACEMENT_FIELDS,
  PLACEMENT_OBJECT_UNIVERSAL_IDENTIFIER,
} from '../constants/universal-identifiers';

// The reverse side of Placement.person. Twenty relations are declared on both objects.
export default defineField({
  universalIdentifier: PERSON_PLACEMENTS_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier,
  type: FieldType.RELATION,
  name: 'placements',
  label: 'Placements',
  icon: 'IconPin',
  relationTargetObjectMetadataUniversalIdentifier: PLACEMENT_OBJECT_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: PLACEMENT_FIELDS.person,
  universalSettings: {
    relationType: RelationType.ONE_TO_MANY,
  },
});
