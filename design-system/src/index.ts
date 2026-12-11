// Rad 98: a 90s retro design system for the web. Importing this module defines every element and
// adds the taskbar to the page.
import { RadButton, RadConfirmation, RadForm, RadNotice, RadReview, RadSummaryItem, RadSummaryList, RadTaskbar, RadTextField } from './components.ts';

export const ELEMENTS: Record<string, CustomElementConstructor> = {
  'rad-button': RadButton,
  'rad-confirmation': RadConfirmation,
  'rad-form': RadForm,
  'rad-notice': RadNotice,
  'rad-review': RadReview,
  'rad-summary-item': RadSummaryItem,
  'rad-summary-list': RadSummaryList,
  'rad-taskbar': RadTaskbar,
  'rad-text-field': RadTextField,
};

for (const [tag, ctor] of Object.entries(ELEMENTS)) {
  if (!customElements.get(tag)) customElements.define(tag, ctor);
}

if (!document.querySelector('rad-taskbar')) document.body.append(document.createElement('rad-taskbar'));

export { RadButton, RadConfirmation, RadForm, RadNotice, RadReview, RadSummaryItem, RadSummaryList, RadTaskbar, RadTextField };
