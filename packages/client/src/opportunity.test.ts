import { describe, expect, it } from "vitest";
import { CrmClient } from "./client.js";

type Call = { url: string; method?: string; body?: any };
const config = { baseUrl: "https://twenty.test", apiKey: "key" };
function fetchMock(calls: Call[], response: any): typeof fetch {
  return (async (input, init) => {
    calls.push({ url: String(input), method: init?.method, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    return new Response(JSON.stringify(response), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
}

describe("CrmClient opportunities", () => {
  it("creates an opportunity against a company and returns its deep link", async () => {
    const calls: Call[] = [];
    const client = new CrmClient(config, fetchMock(calls, { data: { id: "opp1" } }));
    const ref = await client.createOpportunity({ name: "Website rebuild", stage: "QUALIFIED", companyId: "company1" });
    expect(calls[0]).toMatchObject({ url: "https://twenty.test/rest/opportunities", method: "POST", body: { name: "Website rebuild", stage: "QUALIFIED", companyId: "company1" } });
    expect(ref).toMatchObject({ id: "opp1", name: "Website rebuild", stage: "QUALIFIED", companyId: "company1" });
  });

  it("creates an opportunity against a Person without a company", async () => {
    const calls: Call[] = [];
    const client = new CrmClient(config, fetchMock(calls, { data: { id: "opp_person", name: "Free-mail lead", pointOfContactId: "person1" } }));
    const ref = await client.createOpportunity({ name: "Free-mail lead", pointOfContactId: "person1" });
    expect(calls[0]).toMatchObject({ body: { name: "Free-mail lead", pointOfContactId: "person1" } });
    expect(ref).toMatchObject({ id: "opp_person", companyId: null, pointOfContactId: "person1" });
  });

  it("rejects an opportunity with neither a company nor a Person", async () => {
    const calls: Call[] = [];
    const client = new CrmClient(config, fetchMock(calls, { data: { id: "never" } }));
    await expect(client.createOpportunity({ name: "Unlinked" })).rejects.toThrow(/companyId or pointOfContactId/);
    expect(calls).toHaveLength(0);
  });

  it("lists a Person's open opportunities and excludes closed ones", async () => {
    const calls: Call[] = [];
    const client = new CrmClient(config, fetchMock(calls, {
      data: { opportunities: [
        { id: "open1", name: "Open", stage: "PROPOSAL", pointOfContactId: "person1" },
        { id: "closed1", name: "Closed", stage: "CUSTOMER", pointOfContactId: "person1" },
      ] },
    }));
    const listed = await client.listOpportunities({ pointOfContactId: "person1" });
    expect(calls[0].url).toContain("filter=pointOfContactId[eq]:person1");
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({ id: "open1", pointOfContactId: "person1" });
  });

  it("lists company opportunities and updates their stage", async () => {
    const calls: Call[] = [];
    let callNumber = 0;
    const client = new CrmClient(config, (async (input, init) => {
      calls.push({ url: String(input), method: init?.method, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      callNumber += 1;
      const data = callNumber === 1
        ? { opportunities: [{ id: "opp1", name: "Website rebuild", stage: "PROPOSAL", companyId: "company1" }] }
        : { id: "opp1", name: "Website rebuild", stage: "WON", companyId: "company1" };
      return new Response(JSON.stringify({ data }), { status: 200 });
    }) as typeof fetch);
    const listed = await client.listOpportunities({ companyId: "company1" });
    expect(listed).toMatchObject([{ id: "opp1", stage: "PROPOSAL", companyId: "company1" }]);
    const updated = await client.updateOpportunityStage("opp1", "WON");
    expect(calls[1]).toMatchObject({ url: "https://twenty.test/rest/opportunities/opp1", method: "PATCH", body: { stage: "WON" } });
    expect(updated.opportunityUrl).toBe("https://twenty.test/object/opportunity/opp1");
  });
});
