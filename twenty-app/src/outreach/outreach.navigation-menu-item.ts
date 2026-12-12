import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';

import { OUTREACH_PAGE } from '../constants/universal-identifiers';

export default defineNavigationMenuItem({
  universalIdentifier: OUTREACH_PAGE.navigationMenuItem,
  name: 'Outreach lists',
  icon: 'IconMailCheck',
  position: 40,
  type: NavigationMenuItemType.PAGE_LAYOUT,
  pageLayoutUniversalIdentifier: OUTREACH_PAGE.pageLayout,
});
