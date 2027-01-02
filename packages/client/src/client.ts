import { LEAD_STAGES, type LeadLink, type LeadOutcome, type LeadStep, type PlacementStage } from "./lead-record.js";
import type { CrmNoteTarget, CrmPort, LeadFields, LeadRecordPort, NotePort, OutreachCyclePort, PlacementPort, WorkspaceMemberPort } from "./port.js";
import type {
  CrmBrandRef,
  CrmCompanyRef,
  CrmNoteRef,
  CrmOpportunityRef,
  CrmOutreachCycleRef,
  CrmPersonRef,
  CrmPlacementRef,
  CrmTaskRef,
  CrmWorkspaceMemberRef,
} from "./schemas.js";

/**
 * CrmClient — one shared Twenty CRM integration. Wraps Twenty's REST API
 * (companies, people, notes+noteTargets, tasks, opportunities) behind the CrmPort
 * seam, so every runtime reaches client relationships here instead of standing
 * up its own Twenty client.
 *
 * REST facts (developer.twenty.com, verified against a self-hosted v1.15):
 * auth `Authorization: Bearer <key>`, base `<root>/rest`, record deep-link
 * `<root>/object/company/<id>`, notes created via POST /notes then linked via
 * POST /noteTargets. Responses wrap the record(s) under `data`; ids are UUIDs.
 * The Twenty logic was lifted from the proven str-manager twenty-source adapter
 * and expanded (search / get / create company + person).
 */

export interface CrmConfig {
  /** Twenty domain root or domain/rest; normalized either way. */
  baseUrl: string;
  /** Secret, passed in by name (TWENTY_API_KEY) — never stored/logged. */
  apiKey: string;
}

type Fetch = typeof globalThis.fetch;

/** Normalize a configured base into { root, api } (accepts trailing slash or /rest). */
function normalizeBase(raw: string): { root: string; api: string } {
  const root = raw.replace(/\/+$/, "").replace(/\/rest$/, "");
  return { root, api: `${root}/rest` };
}

/** Twenty wraps records under `data` and keys them by object name — tolerate the
 * several shapes seen across versions (record at `data`, `data.<singular>`, or a
 * mutation key like `data.create<Object>`). */
function unwrap(res: unknown, ...keys: string[]): any {
  const data = (res as { data?: unknown })?.data ?? res;
  for (const key of keys) {
    const hit = (data as Record<string, unknown> | null)?.[key];
    if (hit !== undefined && hit !== null) return hit;
  }
  return data;
}

/** Twenty's domainName may be a plain string or a links composite. */
function extractDomain(raw: unknown): string | null {
  if (typeof raw === "string") return raw || null;
  const url = (raw as { primaryLinkUrl?: string; url?: string } | null)?.primaryLinkUrl
    ?? (raw as { url?: string } | null)?.url;
  return url ?? null;
}

/** People arrive as an array, a `{ edges: [{ node }] }` connection, or `{ records }`. */
function extractPeopleRaw(raw: unknown): any[] {
  if (Array.isArray(raw)) return raw;
  const edges = (raw as { edges?: Array<{ node?: unknown }> } | null)?.edges;
  if (Array.isArray(edges)) return edges.map((e) => e.node).filter(Boolean);
  const records = (raw as { records?: unknown[] } | null)?.records;
  if (Array.isArray(records)) return records;
  return [];
}

/**
 * The noteTarget join column for a note's one target. Twenty 2.x links a target
 * through a morph relation, so the columns are `targetCompanyId` and
 * `targetPersonId`; a plain `companyId` is a 400. Throws, before anything is
 * written, unless the target names exactly one Company or one Person.
 */
function noteTarget(target: string | CrmNoteTarget): {
  column: "targetCompanyId" | "targetPersonId";
  id: string;
  ref: { companyId: string } | { personId: string };
} {
  if (typeof target === "string") return { column: "targetCompanyId", id: target, ref: { companyId: target } };
  const { companyId, personId } = target as { companyId?: string; personId?: string };
  if (companyId && !personId) return { column: "targetCompanyId", id: companyId, ref: { companyId } };
  if (personId && !companyId) return { column: "targetPersonId", id: personId, ref: { personId } };
  throw new Error("crm note target must name one Company or one Person");
}

function toPersonRef(raw: any): CrmPersonRef {
  const name = raw?.name ?? {};
  return {
    id: String(raw?.id ?? ""),
    firstName: name.firstName ?? null,
    lastName: name.lastName ?? null,
    email: raw?.emails?.primaryEmail ?? raw?.email ?? null,
    phone: raw?.phones?.primaryPhoneNumber ?? raw?.phone ?? null,
  };
}

/**
 * The relationship lane a Person sits in, independent of any Company. Stored on
 * Twenty's custom `lane` SELECT field (created by `ensurePersonFields`). Twenty
 * requires an option value in UPPER_SNAKE, so `client` is written as `CLIENT`
 * and read back lowercase; the casing never leaves this file.
 */
export const PERSON_LANES = ["client", "partner", "vendor", "prospect", "recruiter", "network", "personal"] as const;
export type PersonLane = (typeof PERSON_LANES)[number];

/** A stored lane value, or null for a Person created before the field existed or holding an unknown option. */
function toLane(raw: unknown): PersonLane | null {
  const value = typeof raw === "string" ? raw.toLowerCase() : "";
  return (PERSON_LANES as readonly string[]).includes(value) ? (value as PersonLane) : null;
}

/** A Person found by contact detail, with the company it is linked to (null when unlinked). */
export interface PersonMatch {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  companyId: string | null;
  /** Null for People created before the `lane` field existed. */
  lane: PersonLane | null;
}

function toPersonMatch(raw: any): PersonMatch {
  const ref = toPersonRef(raw);
  return {
    id: ref.id,
    name: [ref.firstName, ref.lastName].filter(Boolean).join(" ").trim(),
    email: ref.email,
    phone: ref.phone,
    companyId: raw?.companyId ?? raw?.company?.id ?? null,
    lane: toLane(raw?.lane),
  };
}

/**
 * The bare host a domain names, so "https://www.Harbor.com/about" and "harbor.com"
 * compare equal: no scheme, no `www.`, no path, query, port or trailing dot.
 */
function normalizeDomain(raw: string | null | undefined): string | null {
  const host = String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, "")
    .replace(/[/?#].*$/, "")
    .replace(/:\d+$/, "")
    .replace(/^www\./, "")
    .replace(/\.$/, "");
  return host || null;
}

/** The custom Person fields this client writes, as Twenty's metadata API creates them. */
const PERSON_FIELDS = [
  {
    name: "lane",
    type: "SELECT",
    label: "Lane",
    description: "The relationship lane this person sits in, independent of any company.",
    icon: "IconRoad",
    options: PERSON_LANES.map((lane, position) => ({
      value: lane.toUpperCase(),
      label: lane.charAt(0).toUpperCase() + lane.slice(1),
      position,
      color: ["green", "blue", "orange", "purple", "pink", "turquoise", "gray"][position],
    })),
  },
  {
    name: "source",
    type: "TEXT",
    label: "Source",
    description: "Where this person was first captured, e.g. \"sales inbox\".",
    icon: "IconInbox",
  },
] as const;

/** A custom field as Twenty's metadata API creates it. Select values are UPPER_SNAKE. */
export interface FieldSpec {
  name: string;
  label: string;
  type: string;
  description?: string;
  icon?: string;
  options?: ReadonlyArray<{ value: string; label: string; position?: number; color?: string }>;
}

/** What `ensureFields` / `ensurePersonFields` found and did. `created` is empty on a dry run; `missing` is what a run with apply creates. */
export interface PersonFieldsResult {
  present: string[];
  missing: string[];
  created: string[];
}

/** Object metadata arrives with `fields` as an array or a `{ edges: [{ node }] }` connection. */
function extractFields(raw: unknown): any[] | null {
  if (Array.isArray(raw)) return raw;
  const edges = (raw as { edges?: Array<{ node?: unknown }> } | null)?.edges;
  return Array.isArray(edges) ? edges.map((e) => e.node).filter(Boolean) : null;
}

/** The last 10 digits, so "+1 (360) 303-9131" and "3603039131" compare equal; null if too short. */
function phoneKey(raw: string | null | undefined): string | null {
  const digits = String(raw ?? "").replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : null;
}

/**
 * A phone as Twenty's PHONES composite stores it: national digits and the calling code in their own
 * fields. A North American number (10 digits, or 11 with a leading 1) gets +1 and NO country: +1
 * spans the US, Puerto Rico and Canada, and Twenty refuses a stamped "US" on a 787 or 236 number
 * (CONFLICTING_PHONE_COUNTRY_CODE), so it infers the country itself. Anything else is
 * kept as given rather than guessed at.
 */
function twentyPhone(raw: string): Record<string, string> {
  const digits = raw.replace(/\D/g, "");
  const plus = raw.trim().startsWith("+");
  const national = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits.length === 10 && !plus ? digits : null;
  if (national) return { primaryPhoneNumber: national, primaryPhoneCallingCode: "+1" };
  return { primaryPhoneNumber: raw.trim() };
}

/** Every number a raw Person carries: the primary, then each of `additionalPhones`. */
function allPhones(raw: any): string[] {
  const extra = raw?.phones?.additionalPhones;
  const more = Array.isArray(extra) ? extra.map((a: any) => (typeof a === "string" ? a : String(a?.number ?? ""))) : [];
  return [raw?.phones?.primaryPhoneNumber ?? raw?.phone ?? "", ...more].filter(Boolean);
}

export class CrmClient implements CrmPort, LeadRecordPort, WorkspaceMemberPort, NotePort, OutreachCyclePort, PlacementPort {
  private readonly root: string;
  private readonly api: string;

  constructor(
    private readonly config: CrmConfig,
    private readonly fetchImpl: Fetch = globalThis.fetch,
  ) {
    const { root, api } = normalizeBase(config.baseUrl);
    this.root = root;
    this.api = api;
  }

  private async request(method: string, path: string, body?: unknown): Promise<unknown> {
    const res = await this.fetchImpl(`${this.api}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${this.config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!res.ok) {
      // Twenty says why it refused (a field it rejects, a bad value): keep it, or a 400 is a guess.
      const why = await res.text().then((t) => t.replace(/\s+/g, " ").trim().slice(0, 300), () => "");
      throw new Error(`crm ${method} ${path} failed: ${res.status}${why ? ` ${why}` : ""}`);
    }
    return res.json().catch(() => ({}));
  }

  companyUrl(companyId: string): string {
    return `${this.root}/object/company/${companyId}`;
  }

  private toCompanyRef(raw: any): CrmCompanyRef {
    const accountOwnerId = raw?.accountOwnerId !== undefined ? raw.accountOwnerId : raw?.accountOwner?.id;
    return {
      id: String(raw?.id ?? ""),
      name: raw?.name ?? "",
      domainName: extractDomain(raw?.domainName),
      crmUrl: this.companyUrl(String(raw?.id ?? "")),
      ...(accountOwnerId === undefined ? {} : { accountOwnerId: accountOwnerId || null }),
      ...(raw?.relationshipType === undefined ? {} : { relationshipType: raw.relationshipType || null }),
      people: extractPeopleRaw(raw?.people).map(toPersonRef),
    };
  }

  /**
   * The company whose domain is exactly `domain`, after normalising scheme,
   * `www.` and case on both sides; null when none is. Twenty narrows with an
   * ilike substring and the exact comparison happens here, so "harbor.com" never
   * returns "notharbor.com". When several companies share a domain, the first wins.
   */
  async findCompanyByDomain(domain: string): Promise<CrmCompanyRef | null> {
    const wanted = normalizeDomain(domain);
    if (!wanted) return null;
    const filter = `domainName.primaryLinkUrl[ilike]:"%${wanted}%"`;
    const res = await this.request("GET", `/companies?filter=${encodeURIComponent(filter)}&limit=60`);
    const list = unwrap(res, "companies");
    const hit = (Array.isArray(list) ? list : []).find(
      (c) => normalizeDomain(extractDomain(c?.domainName)) === wanted,
    );
    return hit ? this.toCompanyRef(hit) : null;
  }

  /** The companies with this relationship type, such as CLIENT: one page, at most `limit` (200, Twenty's largest). */
  async listCompanies(input: { relationshipType: string; limit?: number }): Promise<CrmCompanyRef[]> {
    const filter = encodeURIComponent(`relationshipType[eq]:"${input.relationshipType}"`);
    const res = await this.request("GET", `/companies?filter=${filter}&depth=1&limit=${input.limit ?? 200}`);
    const list = unwrap(res, "companies");
    return (Array.isArray(list) ? list : []).map((c) => this.toCompanyRef(c));
  }

  async searchCompanies(query: string): Promise<CrmCompanyRef[]> {
    // ilike is case-insensitive substring; wrap in % so partial names match. The value is quoted, as in
    // findCompanyByDomain: unquoted, a comma in the name ("Acme, LLC") splits Twenty's filter and the read is a 400.
    // A double quote or backslash would end the quoted value, so each is a one-character wildcard instead.
    const safe = query.replace(/["\\]/g, "_");
    const filter = encodeURIComponent(`name[ilike]:"%${safe}%"`);
    const res = await this.request("GET", `/companies?filter=${filter}&depth=1&limit=20`);
    const list = unwrap(res, "companies");
    return (Array.isArray(list) ? list : []).map((c) => this.toCompanyRef(c));
  }

  /**
   * People whose primary email, or primary or additional phone, matches; the union,
   * deduped by id, when both are given. Twenty narrows server-side and the exact
   * match is decided here: ilike treats `_` and `%` in an address as wildcards, and a
   * phone is stored as national digits with the calling code in its own field, so a
   * formatted or +1-prefixed number cannot be compared on the server.
   */
  async findPeople(match: { email?: string; phone?: string }): Promise<PersonMatch[]> {
    const found = new Map<string, PersonMatch>();
    const email = match.email?.trim().toLowerCase();
    if (email) {
      for (const raw of await this.listPeople(`emails.primaryEmail[ilike]:"${email}"`)) {
        const person = toPersonMatch(raw);
        if (person.email?.toLowerCase() === email) found.set(person.id, person);
      }
    }
    const phone = phoneKey(match.phone);
    if (phone) {
      // Filter on the last four digits only: no common formatting splits them.
      for (const raw of await this.listPeople(`phones.primaryPhoneNumber[like]:"%${phone.slice(-4)}"`)) {
        const person = toPersonMatch(raw);
        if (phoneKey(person.phone) === phone) found.set(person.id, person);
      }
      // additionalPhones is JSON on Twenty's side: narrowed by the last four digits anywhere in it.
      // A Twenty that refuses the filter costs the second number, never the primary match.
      const extra = await this.listPeople(`phones.additionalPhones[like]:"%${phone.slice(-4)}%"`).catch(() => []);
      for (const raw of extra) {
        if (allPhones(raw).slice(1).some((n) => phoneKey(n) === phone)) {
          const person = toPersonMatch(raw);
          found.set(person.id, person);
        }
      }
    }
    return [...found.values()];
  }

  private async listPeople(filter: string): Promise<any[]> {
    const res = await this.request("GET", `/people?filter=${encodeURIComponent(filter)}&limit=60`);
    const list = unwrap(res, "people");
    return Array.isArray(list) ? list : [];
  }

  async getCompany(companyId: string): Promise<CrmCompanyRef | null> {
    try {
      const res = await this.request("GET", `/companies/${companyId}?depth=1`);
      const raw = unwrap(res, "company");
      if (!raw?.id) return null;
      return this.toCompanyRef(raw);
    } catch {
      return null;
    }
  }

  async createCompany(input: { name: string; domainName?: string }): Promise<CrmCompanyRef> {
    const body: Record<string, unknown> = { name: input.name };
    // Twenty's domainName is a LINKS composite: a bare string is refused with a 400 ("Invalid object value"), which
    // failed every create with a domain and left the caller's Person unwritten.
    const domain = normalizeDomain(input.domainName);
    if (domain) body.domainName = toLinks([`https://${domain}`]);
    const res = await this.request("POST", "/companies", body);
    return this.toCompanyRef(unwrap(res, "createCompany", "company"));
  }

  /**
   * Add a Person, linked to a company when `companyId` is given and standing
   * alone when it is not. `lane` and `source` need the custom fields
   * `ensurePersonFields` creates; Twenty rejects them on a workspace without.
   */
  async createPerson(input: {
    companyId?: string;
    firstName: string;
    lastName?: string;
    email?: string;
    phone?: string;
    lane?: PersonLane;
    source?: string;
  }): Promise<CrmPersonRef> {
    const body: Record<string, unknown> = {
      name: { firstName: input.firstName, lastName: input.lastName ?? "" },
    };
    if (input.companyId) body.companyId = input.companyId;
    if (input.email) body.emails = { primaryEmail: input.email };
    if (input.phone) body.phones = twentyPhone(input.phone);
    if (input.lane) body.lane = input.lane.toUpperCase();
    if (input.source) body.source = input.source;
    const res = await this.request("POST", "/people", body);
    return toPersonRef(unwrap(res, "createPerson", "person"));
  }

  /** Set a Person's name, e.g. one first saved under a phone number. Nothing else on the Person changes. */
  async renamePerson(personId: string, name: { firstName: string; lastName?: string }): Promise<CrmPersonRef> {
    const res = await this.request("PATCH", `/people/${personId}`, { name: { firstName: name.firstName, lastName: name.lastName ?? "" } });
    const raw = unwrap(res, "updatePerson", "person");
    return toPersonRef({ ...raw, id: raw?.id ?? personId });
  }

  /**
   * Set fields on a Person, custom ones included (an outreach sequence's state, say):
   * only the fields given are sent, and `null` clears one. The field must exist on
   * the workspace (see `ensureFields`); Twenty refuses an unknown one with a 400.
   */
  async updatePerson(personId: string, patch: Record<string, unknown>): Promise<CrmPersonRef> {
    const body = definedOnly(patch);
    const res = await this.request("PATCH", `/people/${personId}`, body);
    const raw = unwrap(res, "updatePerson", "person");
    return toPersonRef({ ...raw, id: raw?.id ?? personId });
  }

  /**
   * Make sure Person carries the custom `lane` and `source` fields, creating
   * only what is missing, and only when `apply` is true. A wrapper over
   * `ensureFields`, kept so its callers change nothing.
   */
  async ensurePersonFields(opts: { apply: boolean }): Promise<PersonFieldsResult> {
    return this.ensureFields("person", PERSON_FIELDS, opts);
  }

  /**
   * Make sure an object carries these custom fields, creating only what is
   * missing, and only when `apply` is true. Idempotent: a second run finds them
   * present and writes nothing. A field that exists with the wrong type, or a
   * select missing one of the wanted options, is an error, never an overwrite:
   * changing a live field is an owner's call.
   */
  async ensureFields(
    objectNameSingular: string,
    specs: readonly FieldSpec[],
    opts: { apply: boolean },
  ): Promise<PersonFieldsResult> {
    const objects = unwrap(await this.request("GET", "/metadata/objects"), "objects");
    const target = (Array.isArray(objects) ? objects : []).find((o) => o?.nameSingular === objectNameSingular);
    if (!target?.id) throw new Error(`crm metadata: no ${objectNameSingular} object in this workspace`);
    const fields = extractFields(target.fields);
    if (!fields) throw new Error(`crm metadata: the ${objectNameSingular} object came back without its fields; refusing to create blind`);

    const result: PersonFieldsResult = { present: [], missing: [], created: [] };
    for (const wanted of specs) {
      const existing = fields.find((f) => f?.name === wanted.name);
      if (!existing) {
        result.missing.push(wanted.name);
        continue;
      }
      if (existing.type !== wanted.type) {
        throw new Error(`crm metadata: ${objectNameSingular}.${wanted.name} is ${existing.type}, expected ${wanted.type}`);
      }
      if (wanted.options) {
        const have = new Set((existing.options ?? []).map((o: { value?: string }) => o?.value));
        const absent = wanted.options.filter((o) => !have.has(o.value)).map((o) => o.value);
        if (absent.length) throw new Error(`crm metadata: ${objectNameSingular}.${wanted.name} lacks options ${absent.join(", ")}`);
      }
      result.present.push(wanted.name);
    }
    if (!opts.apply) return result;
    for (const name of result.missing) {
      const wanted = specs.find((f) => f.name === name)!;
      await this.request("POST", "/metadata/fields", { ...wanted, objectMetadataId: target.id, isNullable: true });
      result.created.push(name);
    }
    return result;
  }

  async addNote(target: string | CrmNoteTarget, note: { title?: string; body: string }): Promise<CrmNoteRef> {
    const { column, id, ref } = noteTarget(target);
    const title = note.title ?? (note.body.length > 60 ? `${note.body.slice(0, 57)}...` : note.body);
    // The note entity has no `body` field: its text is `bodyV2`, a RICH_TEXT_V2
    // composite. `markdown` alone is accepted and the workspace derives the
    // blocknote (verified live 2026-08-27). A plain `body` is a 400, "Object note
    // doesn't have any body field", which every caller had been swallowing.
    const created = await this.request("POST", "/notes", { title, bodyV2: { markdown: note.body } });
    const noteId = unwrap(created, "createNote", "note")?.id;
    if (!noteId) throw new Error("crm note create returned no id");
    await this.request("POST", "/noteTargets", { noteId, [column]: id });
    return { id: String(noteId), ...ref };
  }

  /**
   * A company's or a person's notes, newest first. A note, like a task, holds no
   * target of its own: the link is a `noteTarget` join row, so this reads that
   * target's rows and lifts the note off each, dropping a row whose note did not
   * come back expanded.
   */
  async listNotes(input: CrmNoteTarget & { limit?: number }): Promise<CrmNoteRef[]> {
    const { column, id, ref } = noteTarget(input);
    const filter = `${column}[eq]:${encodeURIComponent(id)}`;
    const res = await this.request("GET", `/noteTargets?filter=${filter}&depth=1&limit=${input.limit ?? 50}`);
    const list = unwrap(res, "noteTargets");
    return (Array.isArray(list) ? list : [])
      .map((row) => row?.note)
      .filter((note) => note?.id)
      .map((note) => ({
        id: String(note.id),
        ...ref,
        title: note.title ?? "",
        body: note.bodyV2?.markdown || null,
        createdAt: note.createdAt ?? null,
      }))
      .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  }

  // --- Tasks: the durable half of anything scheduled -----------------------
  //
  // A calendar event is a VIEW. The record that we committed to something, and
  // who it was for, lives here next to the relationship, so it stays answerable
  // long after the event scrolls off a calendar.

  taskUrl(taskId: string): string {
    return `${this.root}/object/task/${taskId}`;
  }

  opportunityUrl(opportunityId: string): string {
    return `${this.root}/object/opportunity/${opportunityId}`;
  }

  /**
   * Create a commitment, then link it to the company through a *Target join row
   * — the same two-step shape as a note.
   *
   * Twenty's task assignee is a WorkspaceMember relation, so callers must pass
   * a WorkspaceMember id, not a Person id. Keep it on the task POST, while the
   * separate taskTarget join below. The body is written as `bodyV2` markdown, as
   * a note's is: a task has no plain `body` field either.
   */
  async createTask(input: {
    title: string;
    dueAt?: string;
    companyId?: string;
    assigneeId?: string;
    body?: string;
  }): Promise<CrmTaskRef> {
    const body: Record<string, unknown> = { title: input.title };
    if (input.dueAt) body.dueAt = input.dueAt;
    if (input.assigneeId) body.assigneeId = input.assigneeId;
    if (input.body) body.bodyV2 = { markdown: input.body };
    const created = await this.request("POST", "/tasks", body);
    const raw = unwrap(created, "createTask", "task");
    const taskId = raw?.id;
    if (!taskId) throw new Error("crm task create returned no id");
    if (input.companyId) {
      // `targetCompanyId`, the morph relation's join column in Twenty 2.x.
      // The task already exists by now, so a failed link must say so and name it:
      // a bare error reads as "nothing happened" and a retry files a duplicate.
      try {
        await this.request("POST", "/taskTargets", { taskId, targetCompanyId: input.companyId });
      } catch (err) {
        throw new Error(
          `crm task ${taskId} was created but not linked to company ${input.companyId} (do not retry the create): ${(err as Error).message}`,
        );
      }
    }
    // What we sent wins over what the create echoed back: Twenty may omit either
    // field from a create response, and the caller's own input is never wrong.
    return {
      ...this.toTaskRef(raw, input.companyId ?? null),
      title: input.title,
      dueAt: input.dueAt ?? null,
      ...(input.body && { body: input.body }),
    };
  }

  /**
   * Every teammate with a login here: the WorkspaceMember ids a task's assignee and an
   * opportunity's owner take, each with its name and login email. Read fresh, up to
   * Twenty's 200-row page.
   */
  async listWorkspaceMembers(): Promise<CrmWorkspaceMemberRef[]> {
    const res = await this.request("GET", "/workspaceMembers?limit=200");
    const list = unwrap(res, "workspaceMembers");
    return (Array.isArray(list) ? list : []).filter((m) => m?.id).map(toWorkspaceMemberRef);
  }

  /**
   * Read commitments back. Two different queries, not one filtered one:
   *
   * A task holds no company of its own — the link lives on a `taskTarget` join
   * row, the same shape notes use — so asking "what is open for this client"
   * means reading that client's targets and lifting the task off each one.
   * Rows whose task did not come back expanded are dropped rather than guessed
   * at, so a caller never receives a ref pointing at a task we cannot name.
   */
  async listTasks(input: { companyId?: string; limit?: number } = {}): Promise<CrmTaskRef[]> {
    const limit = input.limit ?? 50;
    if (!input.companyId) {
      const res = await this.request("GET", `/tasks?depth=1&limit=${limit}`);
      const list = unwrap(res, "tasks");
      return (Array.isArray(list) ? list : []).filter((t) => t?.id).map((t) => this.toTaskRef(t, null));
    }
    const filter = `targetCompanyId[eq]:${encodeURIComponent(input.companyId)}`;
    const res = await this.request("GET", `/taskTargets?filter=${filter}&depth=1&limit=${limit}`);
    const list = unwrap(res, "taskTargets");
    return (Array.isArray(list) ? list : [])
      .map((row) => row?.task)
      .filter((task) => task?.id)
      .map((task) => this.toTaskRef(task, input.companyId ?? null));
  }

  async updateOpportunityStage(opportunityId: string, stage: string): Promise<CrmOpportunityRef> {
    return this.updateOpportunity(opportunityId, { stage });
  }

  /**
   * Patch an opportunity: only the fields given are sent, and what we sent wins over the echo.
   * `null` clears the owner; `stage` and `name` are always values.
   */
  async updateOpportunity(
    opportunityId: string,
    patch: { stage?: string; ownerId?: string | null; name?: string } & LeadFields,
  ): Promise<CrmOpportunityRef> {
    const body = toOpportunityBody(patch);
    const res = await this.request("PATCH", `/opportunities/${opportunityId}`, body);
    const raw = unwrap(res, "updateOpportunity", "opportunity");
    return this.toOpportunityRef({ ...raw, ...body, id: raw?.id ?? opportunityId });
  }

  /** Record the finer step an app works inside the stage (job applications: Applied, InMail sent, ...). */
  async setStep(opportunityId: string, step: LeadStep | null): Promise<CrmOpportunityRef> {
    return this.updateOpportunity(opportunityId, { step });
  }

  /**
   * Close a lead: stage Closed, its outcome, the hours spent scoping (0 when none
   * were) and the close date (now unless given). Twenty refuses a Closed lead
   * without Outcome or Scoping hours, so this throws before writing when either is
   * missing.
   */
  async close(
    opportunityId: string,
    input: { outcome: LeadOutcome; scopingHours: number; closeDate?: string },
  ): Promise<CrmOpportunityRef> {
    const missing = [
      ...(input.outcome ? [] : ["outcome"]),
      ...(Number.isFinite(input.scopingHours) ? [] : ["scopingHours"]),
    ];
    if (missing.length) throw new Error(`crm close: a Closed lead needs ${missing.join(" and ")}; nothing was written`);
    return this.updateOpportunity(opportunityId, {
      stage: LEAD_STAGES.CLOSED,
      outcome: input.outcome,
      scopingHours: input.scopingHours,
      closeDate: input.closeDate ?? new Date().toISOString(),
    });
  }

  // --- Brands: one record per brand, seeded from the brand roster by key -----

  /** Every brand record, read fresh. */
  async listBrands(): Promise<CrmBrandRef[]> {
    const res = await this.request("GET", "/brands?limit=200");
    const list = unwrap(res, "brands");
    return (Array.isArray(list) ? list : []).filter((b) => b?.id).map(toBrandRef);
  }

  /**
   * Create the brand with this `key`, or update the one that has it. Only the
   * fields given are written on an update, so a seed that knows a brand's name but
   * not its owner never clears the owner set by hand.
   */
  async upsertBrand(input: {
    key: string;
    name: string;
    shortTag?: string | null;
    ownerId?: string | null;
    vaultNote?: string | null;
    goal?: string | null;
  }): Promise<CrmBrandRef> {
    const key = input.key.trim();
    if (!key) throw new Error("crm brand: key is required");
    const filter = `key[eq]:"${key}"`;
    const found = unwrap(await this.request("GET", `/brands?filter=${encodeURIComponent(filter)}&limit=2`), "brands");
    const existing = (Array.isArray(found) ? found : []).find((b) => b?.key === key);
    const body: Record<string, unknown> = definedOnly({
      key,
      name: input.name,
      shortTag: input.shortTag,
      ownerId: input.ownerId,
      goal: input.goal,
    });
    if (input.vaultNote !== undefined) body.vaultNote = toLinks(input.vaultNote === null ? [] : [input.vaultNote]);
    if (existing?.id) {
      const res = await this.request("PATCH", `/brands/${existing.id}`, body);
      const raw = unwrap(res, "updateBrand", "brand");
      return toBrandRef({ ...existing, ...raw, ...body, id: existing.id });
    }
    const res = await this.request("POST", "/brands", body);
    const raw = unwrap(res, "createBrand", "brand");
    if (!raw?.id) throw new Error("crm brand create returned no id");
    return toBrandRef({ ...raw, ...body });
  }

  // --- Outreach cycles: one run of a sequence, found by its key and its dates ---

  /**
   * The cycle with this key whose window holds today, or null. Twenty narrows by
   * key; the window is judged here on the YYYY-MM-DD dates, so no date-filter
   * syntax is involved. Two running cycles of one key is a data error, never a guess.
   */
  async findOutreachCycle(sequenceKey: string): Promise<CrmOutreachCycleRef | null> {
    const key = sequenceKey.trim();
    if (!key) throw new Error("crm outreach cycle: sequenceKey is required");
    const filter = encodeURIComponent(`sequenceKey[eq]:"${key}"`);
    const list = unwrap(await this.request("GET", `/outreachCycles?filter=${filter}&limit=60`), "outreachCycles");
    const today = new Date().toISOString().slice(0, 10);
    const running = (Array.isArray(list) ? list : [])
      .filter((c) => c?.id && c.sequenceKey === key)
      .map(toOutreachCycleRef)
      .filter((c) => c.startDate !== null && c.startDate <= today && (c.endDate === null || today <= c.endDate));
    if (running.length > 1) {
      throw new Error(`crm outreach cycle: ${running.length} cycles of "${key}" hold ${today}: ${running.map((c) => c.id).join(", ")}`);
    }
    return running[0] ?? null;
  }

  // --- Placements: our requests to be named on someone else's page, on their own stages ---

  placementUrl(placementId: string): string {
    return `${this.root}/object/placement/${placementId}`;
  }

  /**
   * The placement this sequence opened for this Person, or null. Twenty narrows by
   * Person; the sequence key is compared here. Two is a data error, never a guess.
   */
  async findPlacement(input: { sequenceKey: string; personId: string }): Promise<CrmPlacementRef | null> {
    const key = input.sequenceKey.trim();
    const personId = input.personId.trim();
    if (!key || !personId) throw new Error("crm placement: sequenceKey and personId are required");
    const filter = encodeURIComponent(`personId[eq]:${personId}`);
    const list = unwrap(await this.request("GET", `/placements?filter=${filter}&limit=60`), "placements");
    const hits = (Array.isArray(list) ? list : []).filter((p) => p?.id && p.sequenceKey === key).map((p) => this.toPlacementRef(p));
    if (hits.length > 1) throw new Error(`crm placement: ${hits.length} placements of "${key}" for one person: ${hits.map((p) => p.id).join(", ")}`);
    return hits[0] ?? null;
  }

  async createPlacement(input: {
    name: string;
    stage: PlacementStage;
    targetPage: string;
    sequenceKey?: string;
    personId?: string;
    companyId?: string;
    livePage?: string;
  }): Promise<CrmPlacementRef> {
    if (!input.targetPage.trim()) throw new Error("crm placement: targetPage, the page we ask to be named on, is required");
    const { stage, targetPage, livePage, ...rest } = input;
    const body = toPlacementBody({ stage, targetPage, livePage });
    Object.assign(body, definedOnly(rest));
    const res = await this.request("POST", "/placements", body);
    const raw = unwrap(res, "createPlacement", "placement");
    if (!raw?.id) throw new Error("crm placement create returned no id");
    return this.toPlacementRef({ ...body, ...raw });
  }

  async updatePlacement(
    placementId: string,
    patch: { stage?: PlacementStage; targetPage?: string; livePage?: string | null },
  ): Promise<CrmPlacementRef> {
    const body = toPlacementBody(patch);
    const res = await this.request("PATCH", `/placements/${placementId}`, body);
    const raw = unwrap(res, "updatePlacement", "placement");
    return this.toPlacementRef({ ...raw, ...body, id: raw?.id ?? placementId });
  }

  private toPlacementRef(raw: any): CrmPlacementRef {
    const id = String(raw?.id ?? "");
    return {
      id,
      name: raw?.name ?? "",
      stage: raw?.placementStage ?? null,
      sequenceKey: raw?.sequenceKey ?? null,
      personId: raw?.personId ?? raw?.person?.id ?? null,
      companyId: raw?.companyId ?? raw?.company?.id ?? null,
      targetPage: linkUrls(raw?.targetPage)[0] ?? null,
      livePage: linkUrls(raw?.livePage)[0] ?? null,
      placementUrl: this.placementUrl(id),
    };
  }

  async deleteOpportunity(opportunityId: string): Promise<void> {
    await this.request("DELETE", `/opportunities/${opportunityId}`);
  }

  /**
   * Patch a company. `relationshipType` is the workspace's own select value, passed through.
   * `null` clears either field.
   */
  async updateCompany(
    companyId: string,
    patch: { relationshipType?: string | null; accountOwnerId?: string | null },
  ): Promise<CrmCompanyRef> {
    const res = await this.request("PATCH", `/companies/${companyId}`, definedOnly(patch));
    const raw = unwrap(res, "updateCompany", "company");
    return this.toCompanyRef({ ...raw, id: raw?.id ?? companyId });
  }

  async createOpportunity(
    input: { name: string; stage?: string; companyId?: string; pointOfContactId?: string } & LeadFields,
  ): Promise<CrmOpportunityRef> {
    if (!input.companyId && !input.pointOfContactId) {
      throw new Error("crm opportunity: companyId or pointOfContactId is required");
    }
    const { stage, ...rest } = input;
    const body = toOpportunityBody(rest);
    if (stage) body.stage = stage;
    const res = await this.request("POST", "/opportunities", body);
    const raw = unwrap(res, "createOpportunity", "opportunity");
    if (!raw?.id) throw new Error("crm opportunity create returned no id");
    return this.toOpportunityRef({ ...raw, ...body, stage: stage ?? raw.stage });
  }

  async listOpportunities(input: { companyId?: string; pointOfContactId?: string; limit?: number } = {}): Promise<CrmOpportunityRef[]> {
    const limit = input.limit ?? 50;
    const filterField = input.companyId ? "companyId" : input.pointOfContactId ? "pointOfContactId" : undefined;
    const filterValue = input.companyId ?? input.pointOfContactId;
    const filter = filterField && filterValue ? `?filter=${filterField}[eq]:${encodeURIComponent(filterValue)}&depth=1&limit=${limit}` : `?depth=1&limit=${limit}`;
    const res = await this.request("GET", `/opportunities${filter}`);
    const list = unwrap(res, "opportunities");
    return (Array.isArray(list) ? list : [])
      .filter((item) => item?.id && (!input.pointOfContactId || item?.stage !== LEAD_STAGES.CLOSED))
      .map((item) => this.toOpportunityRef(item));
  }

  private toOpportunityRef(raw: any): CrmOpportunityRef {
    const ref: CrmOpportunityRef = {
      id: String(raw?.id ?? ""),
      name: raw?.name ?? raw?.title ?? "",
      stage: raw?.stage ?? null,
      companyId: raw?.companyId ?? raw?.company?.id ?? null,
      opportunityUrl: this.opportunityUrl(String(raw?.id ?? "")),
    };
    const pointOfContactId = raw?.pointOfContactId ?? raw?.pointOfContact?.id;
    if (pointOfContactId !== undefined) ref.pointOfContactId = pointOfContactId ?? null;
    // The lead record fields, only where the record (or what we sent) carries them.
    const lead: Partial<CrmOpportunityRef> = {
      brandId: raw?.brandId ?? raw?.brand?.id,
      ownerId: raw?.ownerId ?? raw?.owner?.id,
      source: raw?.source,
      sourceDetail: raw?.sourceDetail === undefined ? undefined : linkUrls(raw.sourceDetail)[0] ?? null,
      market: raw?.market,
      type: raw?.leadType,
      step: raw?.step,
      triageVerdict: raw?.triageVerdict,
      passReason: raw?.passReason,
      scopingHours: raw?.scopingHours,
      outcome: raw?.outcome,
      closeDate: raw?.closeDate,
      links: raw?.leadLinks === undefined ? undefined : linkUrls(raw.leadLinks),
      outreachCycleId: raw?.outreachCycleId !== undefined ? raw.outreachCycleId : raw?.outreachCycle?.id,
    };
    return { ...ref, ...definedOnly(lead) };
  }

  async updateTaskDueAt(taskId: string, dueAt: string): Promise<CrmTaskRef> {
    return this.updateTask(taskId, { dueAt });
  }

  /** Move a commitment between columns. */
  async updateTaskStatus(taskId: string, status: string): Promise<CrmTaskRef> {
    return this.updateTask(taskId, { status });
  }

  /**
   * Patch a task: only the fields given are sent, and what we sent wins over the echo.
   * `assigneeId` is a WorkspaceMember id, as on createTask. `null` clears the fields that
   * may be empty (assignee, due date); `status` is always a value.
   */
  async updateTask(
    taskId: string,
    patch: { status?: string; dueAt?: string | null; assigneeId?: string | null },
  ): Promise<CrmTaskRef> {
    const updated = await this.request("PATCH", `/tasks/${taskId}`, definedOnly(patch));
    const raw = unwrap(updated, "updateTask", "task");
    const { companyId: _notOnTheTask, ...ref } = this.toTaskRef({ ...raw, id: raw?.id ?? taskId }, null);
    const companyId = await this.taskCompanyId(taskId);
    return {
      ...ref,
      ...(companyId !== undefined && { companyId }),
      ...(patch.status !== undefined && { status: patch.status }),
      ...(patch.dueAt !== undefined && { dueAt: patch.dueAt }),
    };
  }

  /**
   * The client a task is linked to, read off its taskTarget rows: a task holds no
   * company of its own, so the patch echo cannot say. Null when the task has no
   * client; undefined when the read failed or came back unrecognisable, so the
   * caller omits the field rather than reporting a link gone that we simply could
   * not see. Never throws: the patch it follows has already landed.
   */
  private async taskCompanyId(taskId: string): Promise<string | null | undefined> {
    try {
      const res = await this.request("GET", `/taskTargets?filter=taskId[eq]:${encodeURIComponent(taskId)}&limit=5`);
      const rows = unwrap(res, "taskTargets");
      if (!Array.isArray(rows)) return undefined;
      const companyOf = (row: any): unknown => row?.targetCompanyId ?? row?.companyId;
      const linked = rows.find((row) => {
        const id = companyOf(row);
        return typeof id === "string" && id.length > 0;
      });
      return linked ? String(companyOf(linked)) : null;
    } catch {
      return undefined;
    }
  }

  /** Shape a raw Twenty task record into the ref callers get. `companyId` is
   * passed in rather than read off the record because the task never carries it. */
  private toTaskRef(raw: any, companyId: string | null): CrmTaskRef {
    const id = String(raw?.id ?? "");
    return {
      id,
      title: raw?.title ?? "",
      dueAt: raw?.dueAt ?? null,
      companyId,
      status: raw?.status ?? null,
      ...(raw?.bodyV2 !== undefined && { body: raw.bodyV2?.markdown || null }),
      taskUrl: this.taskUrl(id),
    };
  }

  async deleteTask(taskId: string): Promise<void> {
    await this.request("DELETE", `/tasks/${taskId}`);
  }
}

/** A PATCH body with the undefined keys dropped, so an absent field is never cleared. */
function definedOnly<T extends Record<string, unknown>>(patch: T): Partial<T> {
  return Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) as Partial<T>;
}

/**
 * The lead fields as Twenty's REST API takes them. Two API names differ from the
 * client's: Twenty reserves `type` and `links` as field names, so the fields are
 * `leadType` and `leadLinks`. Links are LINKS composites; `null` clears one (an empty
 * composite, which Twenty accepts where it refuses a bare null).
 */
export function toOpportunityBody(fields: LeadFields & { stage?: string; name?: string; companyId?: string }): Record<string, unknown> {
  const { type, links, sourceDetail, waitingOnDraft, ...rest } = fields;
  const body: Record<string, unknown> = definedOnly(rest as Record<string, unknown>);
  if (type !== undefined) body.leadType = type;
  if (sourceDetail !== undefined) body.sourceDetail = toLinks(sourceDetail === null ? [] : [sourceDetail]);
  if (links !== undefined) body.leadLinks = toLinks(links ?? []);
  if (waitingOnDraft !== undefined) body.waitingOnDraft = toLinks(waitingOnDraft === null ? [] : [waitingOnDraft]);
  return body;
}

/**
 * A placement's stage and pages as Twenty's REST API takes them. The stage field is
 * `placementStage`, so it can never be read as the Opportunity `stage`. A LIVE stage
 * without `livePage` is refused here, before Twenty is asked.
 */
function toPlacementBody(fields: { stage?: PlacementStage; targetPage?: string; livePage?: string | null }): Record<string, unknown> {
  if (fields.stage === "LIVE" && !fields.livePage?.trim()) {
    throw new Error("crm placement: a LIVE placement needs livePage, the URL where we are named");
  }
  const body: Record<string, unknown> = {};
  if (fields.stage !== undefined) body.placementStage = fields.stage;
  if (fields.targetPage !== undefined) body.targetPage = toLinks([fields.targetPage]);
  if (fields.livePage !== undefined) body.livePage = toLinks(fields.livePage === null ? [] : [fields.livePage]);
  return body;
}

/** A Twenty LINKS composite: the first link is the primary, the rest secondary. */
function toLinks(links: readonly LeadLink[]): Record<string, unknown> {
  const [first, ...more] = links.map((l) => (typeof l === "string" ? { url: l, label: "" } : { url: l.url, label: l.label ?? "" }));
  return {
    primaryLinkUrl: first?.url ?? "",
    primaryLinkLabel: first?.label ?? "",
    secondaryLinks: more,
  };
}

/** The URLs a LINKS composite holds, primary first; empty for an empty or absent one. */
function linkUrls(raw: unknown): string[] {
  const links = raw as { primaryLinkUrl?: string; secondaryLinks?: Array<{ url?: string }> | null } | null;
  if (!links) return [];
  return [links.primaryLinkUrl ?? "", ...(links.secondaryLinks ?? []).map((l) => l?.url ?? "")].filter(Boolean);
}

/** A WorkspaceMember's `name` is a FULL_NAME composite; its login email is `userEmail`. */
function toWorkspaceMemberRef(raw: any): CrmWorkspaceMemberRef {
  const name = raw?.name ?? {};
  return {
    id: String(raw.id),
    name: [name.firstName, name.lastName].filter(Boolean).join(" ").trim(),
    email: raw?.userEmail || null,
  };
}

function toBrandRef(raw: any): CrmBrandRef {
  return {
    id: String(raw?.id ?? ""),
    key: raw?.key ?? "",
    name: raw?.name ?? "",
    shortTag: raw?.shortTag ?? null,
    ownerId: raw?.ownerId ?? raw?.owner?.id ?? null,
    vaultNote: linkUrls(raw?.vaultNote)[0] ?? null,
    goal: raw?.goal ?? null,
  };
}

/** Twenty DATE values are YYYY-MM-DD; a longer timestamp is cut to its day. */
function toOutreachCycleRef(raw: any): CrmOutreachCycleRef {
  const day = (v: unknown) => (typeof v === "string" && v ? v.slice(0, 10) : null);
  return {
    id: String(raw.id),
    sequenceKey: raw?.sequenceKey ?? "",
    brandId: raw?.brandId ?? raw?.brand?.id ?? null,
    startDate: day(raw?.startDate),
    endDate: day(raw?.endDate),
    verdict: raw?.verdict ?? null,
  };
}
