import { useCallback, useEffect, useState } from 'react';
import { RestApiClient } from 'twenty-client-sdk/rest';
import { defineFrontComponent, PageLayoutType } from 'twenty-sdk/define';

import { CHANNEL_REVIEW } from '../constants/universal-identifiers';
import type { LeadType } from '../lead-record.ts';
import { loadChannelReview, type ChannelReviewData } from './channel-review';
import { ChannelReviewView } from './channel-review-view';

// The channel review page: loads the closed leads, the cycle replies and the cycles
// as the person viewing, then shows them for the Type picked, Project by default.

const message = { padding: 16, fontSize: 13 };

const ChannelReview = () => {
  const [data, setData] = useState<ChannelReviewData | null>(null);
  const [type, setType] = useState<LeadType>('PROJECT');
  const [failure, setFailure] = useState<string | null>(null);

  const load = useCallback(async () => {
    setFailure(null);
    try {
      const client = new RestApiClient();
      setData(await loadChannelReview((path, query) => client.get(path, { query })));
    } catch (err) {
      setFailure(`Could not load the channel review: ${err instanceof Error ? err.message : String(err)}`);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (failure) return <div role="alert" style={message}>{failure}</div>;
  if (!data) return <div style={message}>Loading…</div>;
  return <ChannelReviewView data={data} type={type} onType={setType} onRefresh={() => void load()} />;
};

export default defineFrontComponent({
  universalIdentifier: CHANNEL_REVIEW.frontComponent,
  name: 'channel-review',
  description: 'Wins per scoping hour by Source for one lead Type, and each outreach cycle\'s positive replies and calls booked.',
  component: ChannelReview,
  widgetAvailability: { pageLayoutType: PageLayoutType.DASHBOARD },
});
