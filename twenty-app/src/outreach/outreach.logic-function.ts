import { defineLogicFunction } from 'twenty-sdk/define';
import { Response, type RoutePayload } from 'twenty-sdk/logic-function';

import { OUTREACH_PAGE } from '../constants/universal-identifiers';
import { askOutreach } from './outreach';

// POST /s/outreach/page: what the outreach page asks, passed on as the person who asked.
// Only TWENTY_APP_ACCESS_TOKEN, the caller's, is ever sent: the app's own token names
// nobody. Always 200, so the page can show a refusal in its own words.
export default defineLogicFunction({
  universalIdentifier: OUTREACH_PAGE.logicFunction,
  name: 'outreach-page',
  description: "Passes the outreach page's reads and clicks to the outreach service, as the person signed in.",
  timeoutSeconds: 60,
  httpRouteTriggerSettings: { path: '/outreach/page', httpMethod: 'POST', isAuthRequired: true },
  handler: async (event: RoutePayload) => {
    const vars = process.env;
    return new Response(await askOutreach(event.body, { serviceUrl: vars.OUTREACH_SERVICE_URL, userToken: vars.TWENTY_APP_ACCESS_TOKEN, fetchFn: fetch }), { status: 200 });
  },
});
