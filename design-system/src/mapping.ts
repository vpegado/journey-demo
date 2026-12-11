// How each Rad 98 component schema becomes a web element, in the shape of the web renderer's
// WebMapping. test/design-system.test.ts checks it against the schemas.
import type { WebMapping } from '@journey-atlas/web-renderer';

export const ACTION_EVENT = 'rad-action';

export const RAD_MAPPING: WebMapping = {
  Button: {
    tag: 'rad-button',
    props: { label: { content: true }, action: { attribute: 'action', action: true }, variant: { attribute: 'variant' } },
  },
  Form: {
    tag: 'rad-form',
    props: {
      title: { attribute: 'heading' },
      description: { attribute: 'description' },
      step: { attribute: 'step' },
      steps: { attribute: 'steps' },
      submit: { slot: 'submit' },
      back: { slot: 'back' },
      cancel: { slot: 'cancel' },
    },
    children: true,
  },
  TextField: {
    tag: 'rad-text-field',
    props: {
      bind: { attribute: 'name' },
      label: { attribute: 'label' },
      hint: { attribute: 'hint' },
      required: { attribute: 'required' },
      inputType: { attribute: 'input-type' },
      autocomplete: { attribute: 'autocomplete' },
      size: { attribute: 'size' },
    },
  },
  ReviewAndConfirm: {
    tag: 'rad-review',
    props: {
      title: { attribute: 'heading' },
      description: { attribute: 'description' },
      step: { attribute: 'step' },
      steps: { attribute: 'steps' },
      primaryAction: { slot: 'submit' },
      back: { slot: 'back' },
    },
    children: true,
  },
  SummaryList: {
    tag: 'rad-summary-list',
    props: { title: { attribute: 'heading' }, action: { slot: 'action' } },
    children: true,
  },
  SummaryItem: {
    tag: 'rad-summary-item',
    props: {
      label: { attribute: 'label' },
      value: { content: true, fromContext: true },
      format: { renderer: 'text, number, currency or date, formatted for the step\'s locale' },
      currency: { renderer: 'The currency code the currency format uses' },
    },
  },
  Notice: {
    tag: 'rad-notice',
    props: { tone: { attribute: 'tone' }, title: { attribute: 'heading' }, message: { content: true }, action: { slot: 'action' } },
  },
  Confirmation: {
    tag: 'rad-confirmation',
    props: { title: { attribute: 'heading' }, message: { content: true }, action: { slot: 'action' } },
  },
};
