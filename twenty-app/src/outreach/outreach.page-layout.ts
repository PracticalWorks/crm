import { definePageLayout, PageLayoutTabLayoutMode, PageLayoutWidgetVerticalListHeightBehavior } from 'twenty-sdk/define';

import { OUTREACH_PAGE } from '../constants/universal-identifiers';

// The outreach lists as their own page, opened from the sidebar, at the full height of the page.
export default definePageLayout({
  universalIdentifier: OUTREACH_PAGE.pageLayout,
  name: 'Outreach lists',
  type: 'STANDALONE_PAGE',
  tabs: [
    {
      universalIdentifier: OUTREACH_PAGE.tab,
      title: 'Outreach lists',
      position: 0,
      icon: 'IconMailCheck',
      layoutMode: PageLayoutTabLayoutMode.VERTICAL_LIST,
      widgets: [
        {
          universalIdentifier: OUTREACH_PAGE.widget,
          title: 'Outreach lists',
          type: 'FRONT_COMPONENT',
          heightBehavior: PageLayoutWidgetVerticalListHeightBehavior.TAB_VIEWPORT,
          configuration: { configurationType: 'FRONT_COMPONENT', frontComponentUniversalIdentifier: OUTREACH_PAGE.frontComponent },
        },
      ],
    },
  ],
});
