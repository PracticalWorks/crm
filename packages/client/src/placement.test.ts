import { describe, expect, it } from "vitest";
import { CrmClient } from "./client.js";
import { LEAD_STAGES, PLACEMENT_STAGES } from "./lead-record.js";

interface Call {
  url: string;
  method?: string;
  body?: any;
}

/** A fake Twenty: records every request and answers each with `routes`. */
function makeFetch(calls: Call[], routes: (url: string, method?: string) => unknown = () => ({})) {
  return (async (url: string, init?: any) => {
    calls.push({ url, method: init?.method, body: init?.body ? JSON.parse(init.body) : undefined });
    return { ok: true, status: 200, json: async () => routes(url, init?.method) };
  }) as unknown as typeof fetch;
}

const CONFIG = { baseUrl: "https://twenty.test", apiKey: "k" };
const links = (url: string) => ({ primaryLinkUrl: url, primaryLinkLabel: "", secondaryLinks: [] });

describe("placement stages", () => {
  it("are pitched, replied, agreed, live, declined, and share no value with the lead pipeline", () => {
    expect(PLACEMENT_STAGES.map((s) => s.value)).toEqual(["PITCHED", "REPLIED", "AGREED", "LIVE", "DECLINED"]);
    const lead = new Set<string>(Object.values(LEAD_STAGES));
    for (const s of PLACEMENT_STAGES) expect(lead.has(s.value)).toBe(false);
  });
});

describe("CrmClient.createPlacement", () => {
  it("posts to /placements with placementStage and the page as a LINKS composite, never to /opportunities", async () => {
    const calls: Call[] = [];
    const client = new CrmClient(CONFIG, makeFetch(calls, () => ({ data: { createPlacement: { id: "pl_1" } } })));
    const ref = await client.createPlacement({
      name: "Harbor: pitch-list",
      stage: "PITCHED",
      targetPage: "https://harbor.test/best-tools",
      sequenceKey: "pitch-list",
      personId: "pe_1",
      companyId: "co_1",
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ method: "POST", url: "https://twenty.test/rest/placements" });
    expect(calls[0]!.body).toEqual({
      name: "Harbor: pitch-list",
      placementStage: "PITCHED",
      targetPage: links("https://harbor.test/best-tools"),
      sequenceKey: "pitch-list",
      personId: "pe_1",
      companyId: "co_1",
    });
    expect(calls[0]!.body).not.toHaveProperty("stage");
    expect(ref).toEqual({
      id: "pl_1",
      name: "Harbor: pitch-list",
      stage: "PITCHED",
      sequenceKey: "pitch-list",
      personId: "pe_1",
      companyId: "co_1",
      targetPage: "https://harbor.test/best-tools",
      livePage: null,
      placementUrl: "https://twenty.test/object/placement/pl_1",
    });
  });

  it("refuses a placement with no page, and a live one with no URL where we are named, before asking Twenty", async () => {
    const calls: Call[] = [];
    const client = new CrmClient(CONFIG, makeFetch(calls));
    await expect(client.createPlacement({ name: "x", stage: "PITCHED", targetPage: "  " })).rejects.toThrow("targetPage");
    await expect(client.createPlacement({ name: "x", stage: "LIVE", targetPage: "https://a.test" })).rejects.toThrow("livePage");
    expect(calls).toHaveLength(0);
  });
});

describe("CrmClient.updatePlacement", () => {
  it("moves the stage and records where we are named", async () => {
    const calls: Call[] = [];
    const client = new CrmClient(CONFIG, makeFetch(calls, () => ({ data: { updatePlacement: { id: "pl_1", targetPage: links("https://a.test") } } })));
    const ref = await client.updatePlacement("pl_1", { stage: "LIVE", livePage: "https://a.test/tools#us" });
    expect(calls[0]).toMatchObject({ method: "PATCH", url: "https://twenty.test/rest/placements/pl_1" });
    expect(calls[0]!.body).toEqual({ placementStage: "LIVE", livePage: links("https://a.test/tools#us") });
    expect(ref).toMatchObject({ id: "pl_1", stage: "LIVE", targetPage: "https://a.test", livePage: "https://a.test/tools#us" });
  });

  it("sends only what it is given, and refuses LIVE without livePage in the same call", async () => {
    const calls: Call[] = [];
    const client = new CrmClient(CONFIG, makeFetch(calls, () => ({ data: { updatePlacement: { id: "pl_1" } } })));
    await client.updatePlacement("pl_1", { stage: "REPLIED" });
    expect(calls[0]!.body).toEqual({ placementStage: "REPLIED" });
    await expect(client.updatePlacement("pl_1", { stage: "LIVE" })).rejects.toThrow("livePage");
    expect(calls).toHaveLength(1);
  });
});

describe("CrmClient.findPlacement", () => {
  const record = (id: string, sequenceKey: string) => ({ id, name: id, placementStage: "PITCHED", sequenceKey, personId: "pe_1", companyId: "co_1", targetPage: links("https://a.test") });

  it("asks Twenty for the Person's placements and returns the one of this sequence", async () => {
    const calls: Call[] = [];
    const client = new CrmClient(CONFIG, makeFetch(calls, () => ({ data: { placements: [record("pl_other", "other"), record("pl_1", "pitch-list")] } })));
    expect((await client.findPlacement({ sequenceKey: "pitch-list", personId: "pe_1" }))?.id).toBe("pl_1");
    expect(decodeURIComponent(calls[0]!.url)).toBe("https://twenty.test/rest/placements?filter=personId[eq]:pe_1&limit=60");
    expect(await client.findPlacement({ sequenceKey: "none", personId: "pe_1" })).toBeNull();
  });

  it("throws on two of one sequence for one Person, and on a blank key or Person", async () => {
    const client = new CrmClient(CONFIG, makeFetch([], () => ({ data: { placements: [record("pl_a", "k"), record("pl_b", "k")] } })));
    await expect(client.findPlacement({ sequenceKey: "k", personId: "pe_1" })).rejects.toThrow("2 placements");
    await expect(client.findPlacement({ sequenceKey: " ", personId: "pe_1" })).rejects.toThrow("required");
  });
});
