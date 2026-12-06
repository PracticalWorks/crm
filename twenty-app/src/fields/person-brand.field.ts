import {
  defineField,
  FieldType,
  OnDeleteAction,
  RelationType,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
} from 'twenty-sdk/define';

import { BRAND_FIELDS, BRAND_OBJECT_UNIVERSAL_IDENTIFIER, PERSON_BRAND_FIELD_UNIVERSAL_IDENTIFIER } from '../constants/universal-identifiers';

// Which brand's outreach reached this Person, so People can be filtered and grouped
// by brand. frontdesk writes it with the outreach status. Deleting a brand leaves its
// People, unbranded.
export default defineField({
  universalIdentifier: PERSON_BRAND_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier,
  type: FieldType.RELATION,
  name: 'brand',
  label: 'Brand',
  icon: 'IconBuildingStore',
  relationTargetObjectMetadataUniversalIdentifier: BRAND_OBJECT_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: BRAND_FIELDS.people,
  universalSettings: {
    relationType: RelationType.MANY_TO_ONE,
    onDelete: OnDeleteAction.SET_NULL,
    joinColumnName: 'brandId',
  },
});
