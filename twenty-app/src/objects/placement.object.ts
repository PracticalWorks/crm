import {
  defineObject,
  FieldType,
  OnDeleteAction,
  RelationType,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
} from 'twenty-sdk/define';

import {
  COMPANY_PLACEMENTS_FIELD_UNIVERSAL_IDENTIFIER,
  PERSON_PLACEMENTS_FIELD_UNIVERSAL_IDENTIFIER,
  PLACEMENT_FIELDS,
  PLACEMENT_OBJECT_UNIVERSAL_IDENTIFIER,
} from '../constants/universal-identifiers';
import { PLACEMENT_STAGES } from '../lead-record.ts';
import { selectOptions } from '../select-options';

// Our request to be named on someone else's page. It is not a sales lead, so it is
// its own object with its own stages and never an Opportunity: the lead pipeline,
// its views and its win rates never count one. The stage field is placementStage,
// not stage, so no writer can mistake it for the Opportunity stage.
export default defineObject({
  universalIdentifier: PLACEMENT_OBJECT_UNIVERSAL_IDENTIFIER,
  nameSingular: 'placement',
  namePlural: 'placements',
  labelSingular: 'Placement',
  labelPlural: 'Placements',
  description: "Our request to be named on someone else's page: the page, where it stands, and once live, where we are named.",
  icon: 'IconPin',
  fields: [
    {
      universalIdentifier: PLACEMENT_FIELDS.placementStage,
      name: 'placementStage',
      type: FieldType.SELECT,
      label: 'Stage',
      description: 'Pitched, replied, agreed, live or declined. Never an Opportunity stage.',
      icon: 'IconProgress',
      options: selectOptions(PLACEMENT_STAGES),
    },
    {
      universalIdentifier: PLACEMENT_FIELDS.targetPage,
      name: 'targetPage',
      type: FieldType.LINKS,
      label: 'Page',
      description: 'The page we asked to be named on.',
      icon: 'IconWorldWww',
    },
    {
      universalIdentifier: PLACEMENT_FIELDS.livePage,
      name: 'livePage',
      type: FieldType.LINKS,
      label: 'Live at',
      description: 'Where we are named, once the placement is live.',
      icon: 'IconLink',
    },
    {
      universalIdentifier: PLACEMENT_FIELDS.sequenceKey,
      name: 'sequenceKey',
      type: FieldType.TEXT,
      label: 'Sequence key',
      description: 'The outreach sequence that pitched it. Writers find a Person\'s placement by it.',
      icon: 'IconKey',
    },
    {
      universalIdentifier: PLACEMENT_FIELDS.person,
      name: 'person',
      type: FieldType.RELATION,
      label: 'Person',
      description: 'Who we pitched.',
      icon: 'IconUser',
      relationTargetObjectMetadataUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier,
      relationTargetFieldMetadataUniversalIdentifier: PERSON_PLACEMENTS_FIELD_UNIVERSAL_IDENTIFIER,
      universalSettings: {
        relationType: RelationType.MANY_TO_ONE,
        onDelete: OnDeleteAction.SET_NULL,
        joinColumnName: 'personId',
      },
    },
    {
      universalIdentifier: PLACEMENT_FIELDS.company,
      name: 'company',
      type: FieldType.RELATION,
      label: 'Company',
      description: 'Whose page it is.',
      icon: 'IconBuildingSkyscraper',
      relationTargetObjectMetadataUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.company.universalIdentifier,
      relationTargetFieldMetadataUniversalIdentifier: COMPANY_PLACEMENTS_FIELD_UNIVERSAL_IDENTIFIER,
      universalSettings: {
        relationType: RelationType.MANY_TO_ONE,
        onDelete: OnDeleteAction.SET_NULL,
        joinColumnName: 'companyId',
      },
    },
  ],
});
