import { AggregateOperations, defineView, ViewType } from 'twenty-sdk/define';

import { PLACEMENT_FIELDS, PLACEMENT_OBJECT_UNIVERSAL_IDENTIFIER, VIEWS } from '../constants/universal-identifiers';
import { PLACEMENT_STAGES } from '../lead-record.ts';

const COLUMNS = [
  '869d9d05-f429-4cff-b589-c0beec5cd253',
  '69fc56e7-6897-4719-96cc-c8939df0f091',
  '7be1828c-41df-4a33-9a92-3d0cb4542709',
  'da7aa064-3f0a-496d-8e4e-6a09e43996ab',
  '206f62b2-27b2-41dd-bd38-29c6db64d0d4',
] as const;

// Every placement by stage, pitched to live or declined. Its own board: a placement
// never appears on the lead pipeline.
export default defineView({
  universalIdentifier: VIEWS.placements,
  name: 'Placements',
  objectUniversalIdentifier: PLACEMENT_OBJECT_UNIVERSAL_IDENTIFIER,
  type: ViewType.KANBAN,
  icon: 'IconPin',
  position: 0,
  mainGroupByFieldMetadataUniversalIdentifier: PLACEMENT_FIELDS.placementStage,
  kanbanAggregateOperation: AggregateOperations.COUNT,
  fields: [
    { universalIdentifier: '1d52063c-a939-4d39-afae-f20ac7717ebe', fieldMetadataUniversalIdentifier: PLACEMENT_FIELDS.targetPage, position: 0, isVisible: true },
    { universalIdentifier: 'f0a15a38-9791-4ecb-ae1a-e5648f77eda1', fieldMetadataUniversalIdentifier: PLACEMENT_FIELDS.company, position: 1, isVisible: true },
    { universalIdentifier: '3633750e-7cb8-46e5-a4c2-ae3b939f9f4b', fieldMetadataUniversalIdentifier: PLACEMENT_FIELDS.person, position: 2, isVisible: true },
    { universalIdentifier: '4c31c432-2848-48ed-bc0d-8f5c172c35b7', fieldMetadataUniversalIdentifier: PLACEMENT_FIELDS.livePage, position: 3, isVisible: true },
  ],
  groups: PLACEMENT_STAGES.map((stage, position) => ({
    universalIdentifier: COLUMNS[position] as string,
    fieldValue: stage.value,
    position,
    isVisible: true,
  })),
});
