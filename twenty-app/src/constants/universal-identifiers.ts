// Stable identifiers for everything this app declares. Generated once; never edit
// one, or Twenty treats the entity as deleted and re-created (and drops its data).
export const APPLICATION_UNIVERSAL_IDENTIFIER = '8808f5db-2322-4cf7-a4c4-68c010fba5f7';
export const DEFAULT_ROLE_UNIVERSAL_IDENTIFIER = '8e408c4a-2110-433a-997c-1f1a20f94e7c';

export const BRAND_OBJECT_UNIVERSAL_IDENTIFIER = '15267724-6ae3-4cfc-afd4-00f5269476dc';
export const BRAND_FIELDS = {
  key: '4975ca43-7c3c-4c31-a8af-fa8f0e7e063f',
  shortTag: '43a888e1-fd96-4f58-b527-5018724737bd',
  owner: 'b2eddafd-7cac-473d-8463-1a15ba54959c',
  vaultNote: 'b8f185bb-eaac-479d-8b39-1009d2c5f314',
  goal: '0c59077d-ba2f-40d9-97b5-034da0c06833',
  opportunities: 'acf6d818-86a9-4daa-9887-0f657c554719',
  outreachCycles: '578ef275-11c9-45da-885f-dbba7f8c1c4c',
  people: 'bf62a5c0-45c7-481b-885a-39f576d70cbb',
} as const;
export const BRAND_KEY_UNIQUE_INDEX_UNIVERSAL_IDENTIFIER = '68c60602-948b-4c63-8dac-3ff2ff62e1e6';
export const BRAND_KEY_UNIQUE_INDEX_FIELD_UNIVERSAL_IDENTIFIER = 'c3508786-25d0-4827-a3c0-99b4cf3a7586';

/** An outreach cycle: a two-week experiment, its enrolled People and the leads it opened. */
export const OUTREACH_CYCLE_OBJECT_UNIVERSAL_IDENTIFIER = 'd11c4e41-ee40-43dd-8b19-5d5ab071aabc';
export const OUTREACH_CYCLE_FIELDS = {
  audience: '4c23ad57-7a99-4561-a704-4ec20c163243',
  hook: '8c73b572-6411-4efd-8822-de460754dcdc',
  ask: '65612bed-f8a5-45fa-be05-52ba8900c96d',
  brand: 'efee909a-a9c2-47b3-90c0-6d29c4bbded5',
  startDate: '2cbf9ce2-1206-4580-a1f0-bae4198a873b',
  endDate: '4a68e0e0-1398-4235-9d9f-ca867c9e65b6',
  verdict: '76f25adb-7ae7-4064-822f-5de8225068ab',
  people: '6ef0f4ba-daec-4dac-9eaa-30cc161af205',
  opportunities: '307e6f89-3e24-446c-9096-d785c68de67a',
  sequenceKey: 'c4c92b08-3722-442b-9a4c-2a94292d6156',
  approval: 'f5900cc0-f709-4de1-b700-0fa889dfb890',
  firstEmail: '81f9ce62-b857-4904-bc67-61eb906c9b36',
  followUps: '9145d92c-aa43-45e7-8bbd-f47835000d49',
  toEmail: '9259dc6b-eaac-461c-b83a-6740f241ceb2',
  emailed: 'afde72bf-6c88-456c-a820-763d8474cb61',
  replied: '6e5da219-a6f4-4508-aee1-2ca7d6f0ea79',
  bounced: '15d8e11e-e4e5-4f65-9414-a57436c40a0b',
  nextSend: 'f7ff855a-3b77-456c-a21a-9497ecac82ad',
} as const;
/** The reverse side of OutreachCycle.people, on the standard Person object. */
export const PERSON_OUTREACH_CYCLE_FIELD_UNIVERSAL_IDENTIFIER = '9e7f0ed9-956a-4814-a9b8-b20fd2036ef7';

/** A placement: our request to be named on someone else's page, on its own stages. */
export const PLACEMENT_OBJECT_UNIVERSAL_IDENTIFIER = 'b62aec59-6e67-4356-8748-b329f703e674';
export const PLACEMENT_FIELDS = {
  placementStage: '2ca36a71-38b7-454b-8c15-a5043f55e88d',
  targetPage: 'c7469698-98c1-4343-abf5-b1f638325328',
  livePage: '12931cc7-cb99-4947-ba45-377c85370b04',
  sequenceKey: 'cbb52abe-b1f7-4327-b76e-eaa580f2ce6b',
  person: '5924667c-6ada-41c9-98b1-b810b42e185a',
  company: 'ca1dbf44-ed4e-4b95-87d9-bb97ac81a026',
} as const;
/** The reverse sides of Placement.person and Placement.company, on the standard objects. */
/** Person.brand: which brand's outreach reached this Person. Reverse side is Brand.people. */
export const PERSON_BRAND_FIELD_UNIVERSAL_IDENTIFIER = '20860bb2-5124-4e8d-ac80-24b75c6c0b5a';

export const PERSON_PLACEMENTS_FIELD_UNIVERSAL_IDENTIFIER = 'd5c781a4-1d5c-4652-8bc6-e7b353764608';
export const COMPANY_PLACEMENTS_FIELD_UNIVERSAL_IDENTIFIER = '4ae6415b-a258-47b0-abe8-96ab8177b0fd';

/** The reverse side of Brand.owner, on the standard WorkspaceMember object. */
export const WORKSPACE_MEMBER_BRANDS_FIELD_UNIVERSAL_IDENTIFIER = '98e8b426-85a8-4350-87bf-24d071541e0f';
/** The reverse side of Opportunity.waitingOn, on the standard WorkspaceMember object. */
export const WORKSPACE_MEMBER_WAITING_ON_FIELD_UNIVERSAL_IDENTIFIER = '52d0f958-8627-4c1d-84eb-9a090d76a2ea';

/** Fields this app adds to the standard Opportunity object. */
export const OPPORTUNITY_FIELDS = {
  brand: 'dd8bef91-ab6c-42aa-99b6-f7bd6f1d6187',
  source: '61a34fe6-1f19-472d-aa4f-cb9fb434210c',
  sourceDetail: 'f8454a51-ae8b-47e0-a905-47e221e31e3e',
  market: 'e5c0df84-beb5-4e4b-840d-ac350211048c',
  leadType: '4b1ec894-2f52-4d3d-9cb4-370fda0426f4',
  step: '259daaca-6856-48f4-b1fc-b01f68de588c',
  triageVerdict: '66f505db-b476-4e28-b600-1f8cafdeba25',
  passReason: '1d2374f6-238b-468f-b34b-93d18edc502a',
  scopingHours: '0043eb98-e2b6-46b7-960f-c14ee464d1c5',
  outcome: '182a9eda-8de4-4931-a1b0-ef685ce43ee8',
  leadLinks: 'b5c9d170-9851-4494-8705-d476cfc75980',
  waitingOn: '0d4882c9-b2d6-44a0-b045-e2e5b4881fb0',
  waitingOnDraft: '6b306bd7-4766-4b04-986f-02812d0c8e7e',
  waitingOnChannel: '5a70ae33-edb0-4c20-9955-253c391ab876',
  outreachCycle: '702f5b62-ad45-4f6b-af90-0b18c85cc329',
} as const;

/** Fields this app adds to the standard Person object: frontdesk's outreach status. */
export const PERSON_OUTREACH_FIELDS = {
  outreachSequence: '25f41e3b-39b2-436c-80d5-e20a7711620e',
  outreachStep: 'b28d657f-2ab0-4bd9-9e23-2629d312b01b',
  outreachLastSentAt: 'c1de83e4-d957-452e-ba11-06a57d8f85d6',
  outreachState: '4bba7ecb-388f-4471-80d2-63ef6a7e5b8a',
} as const;

/** Why this Person is on the list, in the email's own words. Not one of the four status fields, which frontdesk checks as a set. */
export const PERSON_OUTREACH_REASON_FIELD_UNIVERSAL_IDENTIFIER = 'e4011ed1-0031-4bdf-bc84-dcdf53bc405d';

/** The opportunity hooks: logic functions and the settings they read. */
export const LOGIC_FUNCTIONS = {
  opportunityOpened: '340790fe-9b1f-4b18-a98b-3f79f5d42928',
  opportunityChanged: '684adc1c-03ac-4e09-8149-fbfec7daaa93',
  logLead: '88ac2997-3b64-49df-a1c3-fad890a29184',
} as const;

/** The command-menu form that logs a lead by hand. */
export const LOG_LEAD_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER = 'b7331292-dd42-48a0-9844-dcc4ff0a8056';
export const LOG_LEAD_COMMAND_MENU_ITEM_UNIVERSAL_IDENTIFIER = '859c4640-8ef5-40ec-83c7-1603d2f7f5d2';
export const APPLICATION_VARIABLES = {
  inngestEventUrl: 'b8365c01-6ef2-44b4-bbba-8292ace01578',
  inngestEventKey: 'e101178b-87b4-4191-92ed-3f0a294330bc',
} as const;

export const VIEWS = {
  pipeline: 'ad0c843f-3f50-4814-bd70-cb4074d99531',
  byBrand: '7e6ee6f4-1851-4fd3-b7d4-bb69a13977d7',
  typeProject: '3a2f1566-e4ad-4c4e-8b83-38b707827df2',
  typeContractSeat: '1deab596-eb2d-4f03-ace0-7c634b786484',
  typeJobApplication: 'c34f974e-880a-4e01-b204-4eb10bc1e5a1',
  typeProductSignup: '3fb9cc7d-3828-4bfd-93d5-717f8778b8e0',
  typePartner: '6c890cb4-098c-4cf9-953f-e97c22887e04',
  outreach: '36470b11-0ef5-4078-8a3d-87846a8fa3db',
  waitingOnUs: '907212ba-2ed4-40f8-a83f-4bea5ec1d37f',
  placements: '05a2e1b7-fde0-4b30-8634-0411438721e3',
  outreachByBrand: '5a61d4d6-4efc-49f9-8a32-bb13ed8ea912',
  outreachLists: '85990e37-a3e7-4a52-b40b-850308981992',
} as const;

/** The sidebar entry that opens the outreach lists, grouped by approval. */
export const OUTREACH_LISTS_MENU_ITEM_UNIVERSAL_IDENTIFIER = 'f0ec3b60-1ac8-455e-9236-8929b425231a';

// ─── The triage panel ───
// Kept in one block so the next card in these files merges cleanly.

/** Brand fields: one floor rate per lead Type, keyed by the Type's value. */
export const BRAND_FLOOR_RATE_FIELDS = {
  PROJECT: 'f71ba65e-6e78-4f9f-9eb9-4d1413ad1d8c',
  CONTRACT_SEAT: 'bd1ea7f8-1096-449b-8eeb-4f4507980dbf',
  JOB_APPLICATION: 'edaa44a8-d955-4f02-aa9b-5cd590dc417c',
  PRODUCT_SIGNUP: '3c340f8f-9b0c-4f6b-8696-7b35814e012e',
  PARTNER: '63d5e5fc-6ab2-4f8e-9b19-7a8b671669a1',
} as const;
/** Opportunity fields the triage panel writes. */
export const TRIAGE_OPPORTUNITY_FIELDS = {
  triageChecks: '93b5a8aa-bee2-498e-a28a-e14b17f9f33c',
  fullScope: 'b9620d60-f3d3-4e88-8c7b-2308a18a18d4',
} as const;
export const TRIAGE_LOGIC_FUNCTIONS = {
  triageLead: '6e75bc08-5d19-4288-8123-8d38a9b8baa1',
  startScope: '168dc567-52cd-4bbc-8c18-5db1a5dc4a3e',
} as const;
export const TRIAGE_PANEL_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER = '5f5746a5-e809-4257-ae1e-75d46ef3f976';
export const TRIAGE_PANEL_WIDGET_UNIVERSAL_IDENTIFIER = '400e54eb-c20d-49a3-87e0-31306655e865';

// ─── The lead warden ───

/** The Task field that marks a warden task with the rule that opened it. */
export const WARDEN_TASK_FIELDS = {
  wardenRule: '93f7d869-27c7-4e3d-a244-698c68e7acd3',
} as const;
export const WARDEN_LOGIC_FUNCTIONS = {
  sweep: '6891348e-b393-497e-9e2a-2c4507090f78',
  leadCreated: '028dbce5-ef86-40ab-b71f-89ac12c5cdaf',
  leadUpdated: '7474feec-cfd0-4b51-873f-dce98e05cfb0',
} as const;

/** The validation rules that refuse a Closed lead missing a field channels are ranked by. */
export const CLOSED_LEAD_VALIDATION_RULES = {
  outcome: 'a009d6b8-a018-486e-977f-fdf7bb9aa8e4',
  scopingHours: 'b0002228-6c42-4659-a0c9-20b94bac4ff8',
} as const;

// ─── The channel review ───

/** The channel review page: wins per scoping hour by Source, and each outreach cycle's numbers. */
export const CHANNEL_REVIEW = {
  frontComponent: '456f5089-dbc2-421f-b88d-2d0936583b19',
  pageLayout: '72f39455-1e7f-43aa-a54f-0ea69d41acf5',
  tab: '1d464683-6f1a-4345-a058-cc88a22aa4b9',
  widget: '83546499-8702-4e5a-8d85-6d60ff45c9b8',
  navigationMenuItem: '2b06d916-2b95-43ec-ade6-4ad8615eb222',
} as const;
