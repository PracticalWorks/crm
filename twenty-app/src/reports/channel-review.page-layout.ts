import { definePageLayout, PageLayoutTabLayoutMode, PageLayoutWidgetVerticalListHeightBehavior } from 'twenty-sdk/define';

import { CHANNEL_REVIEW } from '../constants/universal-identifiers';

// The channel review as its own page, opened from the sidebar: one tab holding the
// channel review component at the full height of the page.
export default definePageLayout({
  universalIdentifier: CHANNEL_REVIEW.pageLayout,
  name: 'Channel review',
  type: 'STANDALONE_PAGE',
  tabs: [
    {
      universalIdentifier: CHANNEL_REVIEW.tab,
      title: 'Channel review',
      position: 0,
      icon: 'IconChartBar',
      layoutMode: PageLayoutTabLayoutMode.VERTICAL_LIST,
      widgets: [
        {
          universalIdentifier: CHANNEL_REVIEW.widget,
          title: 'Channel review',
          type: 'FRONT_COMPONENT',
          heightBehavior: PageLayoutWidgetVerticalListHeightBehavior.TAB_VIEWPORT,
          configuration: {
            configurationType: 'FRONT_COMPONENT',
            frontComponentUniversalIdentifier: CHANNEL_REVIEW.frontComponent,
          },
        },
      ],
    },
  ],
});
