// The Rad 98 elements, one per component schema in ../schemas.
import { css, html, LitElement, nothing } from 'lit';
import type { TemplateResult } from 'lit';
import { ART, baseStyles, bevels, pixelArt, RadField, RadStep, RadWizardStep, windowStyles, wizardStyles } from './base.ts';
import type { ActionDetail, Tone } from './base.ts';

/** Button: a bevelled push button. Clicking fires a bubbling `rad-action` with its action. */
export class RadButton extends LitElement {
  static override properties = {
    action: { type: String, reflect: true },
    variant: { type: String, reflect: true },
  };

  static override styles = [
    baseStyles,
    bevels,
    css`
      :host {
        display: inline-block;
      }
      button {
        font: inherit;
        color: inherit;
        min-width: 6.5rem;
        min-height: 2rem;
        padding: 0.25rem 1rem;
        border: 0;
        cursor: pointer;
        position: relative;
      }
      button:active {
        box-shadow:
          inset -1px -1px var(--rad-highlight, #fff),
          inset 1px 1px var(--rad-shadow-dark, #0a0a0a),
          inset -2px -2px var(--rad-face-light, #dfdfdf),
          inset 2px 2px var(--rad-shadow, #808080);
      }
      button:active .label {
        transform: translate(1px, 1px);
      }
      .label {
        display: inline-block;
        padding: 0.0625rem 0.25rem;
        border: 1px dotted transparent;
      }
      button:focus-visible {
        outline: none;
      }
      button:focus-visible .label {
        border-color: var(--rad-text, #000);
      }
      /* The default button: an extra black frame, as Enter presses it. */
      :host([variant='primary']) button {
        outline: 1px solid var(--rad-shadow-dark, #0a0a0a);
        outline-offset: 0;
        font-weight: bold;
      }
      :host([variant='danger']) .label {
        color: var(--rad-critical, #a00000);
        font-weight: bold;
      }
    `,
  ];

  declare action: string;
  declare variant: 'primary' | 'secondary' | 'danger';

  constructor() {
    super();
    this.action = '';
    this.variant = 'secondary';
  }

  override focus(options?: FocusOptions): void {
    this.renderRoot.querySelector('button')?.focus(options);
  }

  override render(): TemplateResult {
    return html`<button class="raised" part="button" type="button" @click=${this.onClick}><span class="label"><slot></slot></span></button>`;
  }

  private onClick(): void {
    if (!this.action) return;
    this.dispatchEvent(new CustomEvent<ActionDetail>('rad-action', { detail: { action: this.action }, bubbles: true, composed: true }));
  }
}

/** TextField: a label, a sunken text box, a hint and an error, if any. */
export class RadTextField extends RadField {
  static override properties = {
    ...RadField.properties,
    inputType: { type: String, attribute: 'input-type' },
    autocomplete: { type: String },
    size: { type: String, reflect: true },
  };

  static override styles = [
    baseStyles,
    bevels,
    css`
      :host {
        display: block;
        margin-bottom: 0.875rem;
      }
      label {
        display: block;
        margin-bottom: 0.25rem;
      }
      .accel {
        text-decoration: underline;
      }
      .required {
        color: var(--rad-critical, #a00000);
        margin-inline-start: 0.125rem;
      }
      .hint {
        display: block;
        font-size: 0.8125rem;
        color: var(--rad-text-muted, #404040);
        margin-bottom: 0.25rem;
      }
      input {
        font: inherit;
        color: inherit;
        width: 100%;
        min-height: 2rem;
        padding: 0.25rem 0.5rem;
        border: 0;
        border-radius: 0;
      }
      :host([size='short']) input {
        width: 11ch;
        min-width: 8rem;
      }
      input:focus-visible {
        outline: 1px dotted var(--rad-text, #000);
        outline-offset: -4px;
      }
      input::selection {
        background: var(--rad-selection, #000080);
        color: #fff;
      }
      .error {
        display: flex;
        align-items: center;
        gap: 0.375rem;
        margin-top: 0.25rem;
        font-size: 0.8125rem;
        font-weight: bold;
        color: var(--rad-critical, #a00000);
      }
      .error svg {
        width: 14px;
        height: auto;
      }
    `,
  ];

  declare inputType: 'text' | 'email' | 'tel' | 'code';
  declare autocomplete: string;
  declare size: 'short' | 'long';

  constructor() {
    super();
    this.inputType = 'text';
    this.autocomplete = '';
    this.size = 'long';
  }

  override render(): TemplateResult {
    const id = this.fieldId;
    const described = [this.hint && `${id}-hint`, this.message && `${id}-error`].filter(Boolean).join(' ');
    // The first letter is underlined, as a menu's access key was. It is only decoration.
    const [first = '', rest = ''] = [this.label.slice(0, 1), this.label.slice(1)];
    return html`
      <label for=${id}><span class="accel">${first}</span>${rest}${this.required ? html`<span class="required" aria-hidden="true">*</span>` : ''}</label>
      ${this.hint ? html`<span class="hint" id="${id}-hint">${this.hint}</span>` : ''}
      <input
        id=${id}
        class="sunken"
        part="input"
        type=${this.inputType === 'code' ? 'text' : this.inputType}
        inputmode=${this.inputType === 'code' ? 'numeric' : nothing}
        .value=${this.current}
        ?required=${this.required}
        pattern=${PATTERN[this.inputType] ?? '.*'}
        autocomplete=${this.autocomplete || 'off'}
        aria-invalid=${this.message ? 'true' : 'false'}
        aria-describedby=${described}
        @input=${this.onInput}
      />
      ${this.message ? html`<span class="error" id="${id}-error" role="alert">${pixelArt(ART.critical)}${this.message}</span>` : ''}
    `;
  }
}

/** What each kind of text box accepts, checked in the browser before the form is sent. */
const PATTERN: Partial<Record<string, string>> = { tel: '\\+?[0-9 \\(\\)\\.\\-]{7,20}', code: '\\s*([0-9]\\s*){6}' };

const isField = (el: Element): el is RadField => el instanceof RadField;

/**
 * Form: a wizard window. Fields go in the default slot; Next in `submit`, and `back` and `cancel`
 * beside it. When Next fires `rad-action`, the form checks every field: if one is invalid the
 * event stops here and focus moves to it. Otherwise it adds every field's value, by name. Back and
 * Cancel pass through without values, so leaving the step never saves half-filled fields. Enter in
 * a field presses Next.
 */
export class RadForm extends RadWizardStep {
  static override styles = [
    baseStyles,
    bevels,
    windowStyles,
    wizardStyles,
    css`
      .fields {
        max-width: 26rem;
      }
      .fields ::slotted(rad-notice) {
        margin-bottom: 0.875rem;
      }
    `,
  ];

  constructor() {
    super();
    this.addEventListener('rad-action', (e) => this.onAction(e));
    this.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.defaultPrevented || !isField(e.target as Element)) return;
      e.preventDefault();
      this.querySelector<HTMLElement>('[slot="submit"]')?.shadowRoot?.querySelector('button')?.click();
    });
  }

  fields(): RadField[] {
    return [...this.querySelectorAll('*')].filter(isField);
  }

  values(): Record<string, string> {
    return Object.fromEntries(this.fields().filter((f) => f.name).map((f) => [f.name, f.value.trim()]));
  }

  reportValidity(): boolean {
    const invalid = this.fields().filter((f) => !f.reportValidity());
    invalid[0]?.focus();
    return invalid.length === 0;
  }

  private onAction(e: CustomEvent<ActionDetail>): void {
    if ((e.target as Element).slot !== 'submit') return;
    if (!this.reportValidity()) {
      e.stopPropagation();
      return;
    }
    e.detail.values = this.values();
  }

  override render(): TemplateResult {
    return html`<div class="window raised">
      ${this.titlebar()}
      <div class="body">
        <div class="wizard">
          ${this.panel()}
          <div>
            ${this.description ? html`<p class="description">${this.description}</p>` : ''} ${this.progress()}
            <div class="fields"><slot></slot></div>
          </div>
        </div>
        <hr class="etched" />
        <div class="buttons"><slot name="back"></slot><slot name="submit"></slot><slot name="cancel"></slot></div>
      </div>
    </div>`;
  }
}

/** ReviewAndConfirm: a wizard window with summaries to check, Back and the button that commits. */
export class RadReview extends RadWizardStep {
  static override styles = [baseStyles, bevels, windowStyles, wizardStyles];

  override render(): TemplateResult {
    return html`<div class="window raised">
      ${this.titlebar()}
      <div class="body">
        <div class="wizard">
          ${this.panel()}
          <div>
            ${this.description ? html`<p class="description">${this.description}</p>` : ''} ${this.progress()}
            <slot></slot>
          </div>
        </div>
        <hr class="etched" />
        <div class="buttons"><slot name="back"></slot><slot name="submit"></slot></div>
      </div>
    </div>`;
  }
}

/** SummaryList: a group box with a legend, its items, and a button to change them. */
export class RadSummaryList extends LitElement {
  static override properties = { heading: { type: String } };

  static override styles = [
    baseStyles,
    css`
      :host {
        display: block;
        margin-bottom: 1.125rem;
      }
      .group {
        position: relative;
        padding: 1rem 0.75rem 0.75rem;
        border: 1px solid var(--rad-shadow, #808080);
        box-shadow:
          1px 1px var(--rad-highlight, #fff),
          inset 1px 1px var(--rad-highlight, #fff);
      }
      h2 {
        position: absolute;
        top: -0.75rem;
        left: 0.5rem;
        margin: 0;
        padding: 0 0.25rem;
        font-size: inherit;
        font-weight: normal;
        background: var(--rad-face, #c0c0c0);
      }
      .items {
        display: grid;
        gap: 0.25rem;
      }
      .action {
        display: flex;
        justify-content: flex-end;
        margin-top: 0.5rem;
      }
    `,
  ];

  declare heading: string;

  constructor() {
    super();
    this.heading = '';
  }

  override render(): TemplateResult {
    return html`<section class="group" aria-label=${this.heading || 'Summary'}>
      ${this.heading ? html`<h2>${this.heading}</h2>` : ''}
      <div class="items"><slot></slot></div>
      <div class="action"><slot name="action"></slot></div>
    </section>`;
  }
}

/** SummaryItem: a label and its value, the element's text. */
export class RadSummaryItem extends LitElement {
  static override properties = { label: { type: String } };

  static override styles = [
    baseStyles,
    css`
      :host {
        display: grid;
        grid-template-columns: minmax(7rem, 11rem) 1fr;
        gap: 0.75rem;
      }
      .label {
        color: var(--rad-text-muted, #404040);
      }
      .value {
        font-weight: bold;
        overflow-wrap: anywhere;
      }
    `,
  ];

  declare label: string;

  constructor() {
    super();
    this.label = '';
  }

  override render(): TemplateResult {
    return html`<span class="label">${this.label}:</span><span class="value"><slot></slot></span>`;
  }
}

const TONE_ICON: Record<Tone, readonly string[]> = { info: ART.info, success: ART.success, warning: ART.warning, critical: ART.critical };

/**
 * Notice: with a heading, a message box window, as a whole step; without one, an inline box with
 * an icon, as the renderer's own notices above a step are.
 */
export class RadNotice extends RadStep {
  static override properties = { ...RadStep.properties, tone: { type: String, reflect: true } };

  static override styles = [
    baseStyles,
    bevels,
    windowStyles,
    css`
      .window {
        max-width: 30rem;
      }
      .message {
        display: flex;
        gap: 1rem;
        align-items: flex-start;
        padding: 0.5rem 0.25rem 0.75rem;
      }
      .message svg {
        width: 33px;
        height: auto;
      }
      .buttons {
        justify-content: center;
      }
      .inline {
        display: flex;
        gap: 0.625rem;
        align-items: flex-start;
        max-width: var(--rad-window-width, 42rem);
        margin-inline: auto;
        padding: 0.625rem 0.75rem;
        background: var(--rad-tooltip, #ffffe1);
        border: 1px solid var(--rad-shadow-dark, #0a0a0a);
        box-shadow: 2px 2px 0 var(--rad-shadow, #808080);
        outline: none;
      }
      .inline:focus-visible {
        outline: 1px dotted var(--rad-text, #000);
        outline-offset: 2px;
      }
      .inline ::slotted([slot='action']) {
        flex: none;
        margin-inline-start: auto;
      }
      .inline svg {
        width: 22px;
        height: auto;
      }
    `,
  ];

  declare tone: Tone;

  constructor() {
    super();
    this.tone = 'info';
  }

  override render(): TemplateResult {
    const icon = TONE_ICON[this.tone] ?? ART.info;
    const role = this.tone === 'critical' || this.tone === 'warning' ? 'alert' : 'status';
    if (!this.heading) {
      return html`<div class="inline" role=${role} tabindex="-1" data-heading>${pixelArt(icon)}<span><slot></slot></span><slot name="action"></slot></div>`;
    }
    return html`<div class="window raised" role=${role}>
      ${this.titlebar(icon)}
      <div class="body">
        <div class="message">${pixelArt(icon)}<span><slot></slot></span></div>
        <div class="buttons"><slot name="action"></slot></div>
      </div>
    </div>`;
  }
}

/** Confirmation: the last window of a wizard that succeeded. */
export class RadConfirmation extends RadStep {
  static override styles = [
    baseStyles,
    bevels,
    windowStyles,
    css`
      .window {
        max-width: 32rem;
      }
      .celebration {
        display: grid;
        justify-items: center;
        gap: 0.75rem;
        padding: 1rem 0.5rem;
        text-align: center;
      }
      .trophy {
        position: relative;
      }
      .trophy svg {
        width: 88px;
        height: auto;
      }
      .sparkle {
        position: absolute;
        color: var(--rad-sparkle, #ff00ff);
        font-size: 1.25rem;
        animation: blink 1s steps(2, start) infinite;
      }
      .sparkle:nth-child(2) {
        top: -0.5rem;
        left: -1.25rem;
      }
      .sparkle:nth-child(3) {
        top: 1.5rem;
        right: -1.5rem;
        color: var(--rad-desktop, #008080);
        animation-delay: 0.5s;
      }
      .sparkle:nth-child(4) {
        bottom: -0.25rem;
        left: -1rem;
        color: var(--rad-title-end, #1084d0);
        animation-delay: 0.25s;
      }
      @keyframes blink {
        to {
          visibility: hidden;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .sparkle {
          animation: none;
        }
      }
      .message {
        font-size: 1.0625rem;
        max-width: 26rem;
      }
      .buttons {
        justify-content: center;
      }
    `,
  ];

  override render(): TemplateResult {
    return html`<div class="window raised" role="status">
      ${this.titlebar(ART.success)}
      <div class="body">
        <div class="celebration">
          <div class="trophy" aria-hidden="true">
            ${pixelArt(ART.trophy)}<span class="sparkle">✦</span><span class="sparkle">✶</span><span class="sparkle">✧</span>
          </div>
          <p class="message"><slot></slot></p>
        </div>
        <div class="buttons"><slot name="action"></slot></div>
      </div>
    </div>`;
  }
}

/**
 * The taskbar along the bottom of the desktop: a Start button that leads to the journey list,
 * and a clock. It is page chrome, not part of a step, so the script adds it to every page.
 */
export class RadTaskbar extends LitElement {
  static override properties = { time: { state: true } };

  static override styles = [
    baseStyles,
    bevels,
    css`
      :host {
        position: fixed;
        inset: auto 0 0 0;
        z-index: 10;
      }
      nav {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 3px 4px;
        box-shadow:
          inset 0 1px var(--rad-face-light, #dfdfdf),
          inset 0 2px var(--rad-highlight, #fff);
      }
      a {
        display: inline-flex;
        align-items: center;
        gap: 0.375rem;
        padding: 0.1875rem 0.5rem;
        font-weight: bold;
        color: inherit;
        text-decoration: none;
      }
      a:focus-visible {
        outline: 1px dotted var(--rad-text, #000);
        outline-offset: -4px;
      }
      a svg {
        width: 18px;
        height: auto;
      }
      .clock {
        padding: 0.1875rem 0.75rem;
        font-size: 0.8125rem;
      }
    `,
  ];

  declare time: string;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    super();
    this.time = '';
  }

  override connectedCallback(): void {
    super.connectedCallback();
    const tick = () => (this.time = new Date().toLocaleTimeString(document.documentElement.lang || undefined, { hour: '2-digit', minute: '2-digit' }));
    tick();
    this.timer = setInterval(tick, 10_000);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearInterval(this.timer);
  }

  override render(): TemplateResult {
    return html`<nav class="raised" aria-label="Taskbar">
      <a class="raised" href=${this.getAttribute('home') ?? '/'}>${pixelArt(ART.computer)}Start</a>
      <span class="clock sunken" aria-hidden="true">${this.time}</span>
    </nav>`;
  }
}

