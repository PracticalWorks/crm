import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';

import { CHANNEL_REVIEW } from '../constants/universal-identifiers';

export default defineNavigationMenuItem({
  universalIdentifier: CHANNEL_REVIEW.navigationMenuItem,
  name: 'Channel review',
  icon: 'IconChartBar',
  position: 50,
  type: NavigationMenuItemType.PAGE_LAYOUT,
  pageLayoutUniversalIdentifier: CHANNEL_REVIEW.pageLayout,
});
