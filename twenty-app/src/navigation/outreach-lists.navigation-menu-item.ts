import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';

import { OUTREACH_LISTS_MENU_ITEM_UNIVERSAL_IDENTIFIER, VIEWS } from '../constants/universal-identifiers';

// Opens the grouped view itself: an item pointing at the object opens Twenty's own
// "All" view, whose columns an app cannot order.
export default defineNavigationMenuItem({
  universalIdentifier: OUTREACH_LISTS_MENU_ITEM_UNIVERSAL_IDENTIFIER,
  name: 'Outreach lists',
  icon: 'IconMailForward',
  position: 0,
  type: NavigationMenuItemType.VIEW,
  viewUniversalIdentifier: VIEWS.outreachLists,
});
