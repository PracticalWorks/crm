import { defineField, FieldType, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import {
  COMPANY_PLACEMENTS_FIELD_UNIVERSAL_IDENTIFIER,
  PLACEMENT_FIELDS,
  PLACEMENT_OBJECT_UNIVERSAL_IDENTIFIER,
} from '../constants/universal-identifiers';

// The reverse side of Placement.company. Twenty relations are declared on both objects.
export default defineField({
  universalIdentifier: COMPANY_PLACEMENTS_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.company.universalIdentifier,
  type: FieldType.RELATION,
  name: 'placements',
  label: 'Placements',
  icon: 'IconPin',
  relationTargetObjectMetadataUniversalIdentifier: PLACEMENT_OBJECT_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: PLACEMENT_FIELDS.company,
  universalSettings: {
    relationType: RelationType.ONE_TO_MANY,
  },
});
