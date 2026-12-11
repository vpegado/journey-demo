// Shared pieces of the Rad 98 design system: bevels, the window frame, pixel-art icons and the
// base classes for steps and fields. Every colour and size comes from a --rad-* token in
// public/rad.css, with the same value as a fallback here.
import { css, html, LitElement, svg } from 'lit';
import type { CSSResult, PropertyValues, SVGTemplateResult, TemplateResult } from 'lit';

/** Detail of the `rad-action` event a button fires. A surrounding form adds its field values. */
export interface ActionDetail {
  action: string;
  values?: Record<string, string>;
  auto?: boolean;
}

declare global {
  interface HTMLElementEventMap {
    'rad-action': CustomEvent<ActionDetail>;
  }
}

export const baseStyles: CSSResult = css`
  :host {
    box-sizing: border-box;
    font-family: var(--rad-font, Tahoma, Verdana, 'Segoe UI', sans-serif);
    font-size: var(--rad-font-size, 0.9375rem);
    line-height: 1.4;
    color: var(--rad-text, #000);
  }
  :host([hidden]) {
    display: none !important;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  .pixel {
    image-rendering: pixelated;
    shape-rendering: crispEdges;
    flex: none;
  }
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;

/** The 3D edges every control has: raised for windows and buttons, sunken for fields. */
export const bevels: CSSResult = css`
  .raised {
    background: var(--rad-face, #c0c0c0);
    box-shadow:
      inset -1px -1px var(--rad-shadow-dark, #0a0a0a),
      inset 1px 1px var(--rad-highlight, #fff),
      inset -2px -2px var(--rad-shadow, #808080),
      inset 2px 2px var(--rad-face-light, #dfdfdf);
  }
  .sunken {
    background: var(--rad-field, #fff);
    box-shadow:
      inset -1px -1px var(--rad-highlight, #fff),
      inset 1px 1px var(--rad-shadow, #808080),
      inset -2px -2px var(--rad-face-light, #dfdfdf),
      inset 2px 2px var(--rad-shadow-dark, #0a0a0a);
  }
  .etched {
    border: 0;
    border-top: 1px solid var(--rad-shadow, #808080);
    border-bottom: 1px solid var(--rad-highlight, #fff);
    margin: 0;
  }
`;

/** A window: a raised frame, a title bar with the step's heading, and a body. */
export const windowStyles: CSSResult = css`
  :host {
    display: block;
  }
  .window {
    padding: 3px;
    max-width: var(--rad-window-width, 42rem);
    margin-inline: auto;
  }
  .titlebar {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    padding: 0.1875rem 0.1875rem 0.1875rem 0.375rem;
    background: linear-gradient(90deg, var(--rad-title, #000080), var(--rad-title-end, #1084d0));
    color: var(--rad-title-text, #fff);
  }
  .titlebar svg {
    width: 16px;
    height: auto;
  }
  h1 {
    flex: 1;
    margin: 0;
    font-size: 1rem;
    font-weight: bold;
    letter-spacing: 0.01em;
    outline: none;
    overflow-wrap: anywhere;
  }
  h1:focus-visible {
    outline: 1px dotted var(--rad-title-text, #fff);
    outline-offset: 1px;
  }
  .controls {
    display: flex;
    gap: 2px;
  }
  .controls span {
    display: grid;
    place-items: center;
    width: 1.125rem;
    height: 1rem;
    font-size: 0.6875rem;
    font-weight: bold;
    line-height: 1;
    color: var(--rad-text, #000);
  }
  .controls span:last-child {
    margin-inline-start: 2px;
  }
  .body {
    padding: 1rem 1rem 0.75rem;
  }
  .description {
    margin: 0 0 1rem;
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 0.5rem;
    padding-top: 0.75rem;
  }
  .buttons ::slotted([slot='cancel']) {
    margin-inline-start: 0.75rem;
  }
`;

// Pixel art: each row is a string, each character a colour, '.' transparent.
const PALETTE: Record<string, string> = {
  k: '#000000',
  g: '#808080',
  s: '#c0c0c0',
  w: '#ffffff',
  b: '#000080',
  B: '#1084d0',
  c: '#00ffff',
  t: '#008080',
  r: '#d40000',
  y: '#ffd800',
  G: '#00a800',
  m: '#ff00ff',
};

export function pixelArt(rows: readonly string[], label?: string): SVGTemplateResult {
  const width = Math.max(...rows.map((r) => r.length));
  const rects = rows.flatMap((row, y) =>
    [...row].map((ch, x) => (ch === '.' ? null : svg`<rect x=${x} y=${y} width="1" height="1" fill=${PALETTE[ch] ?? ch}></rect>`)),
  );
  return svg`<svg class="pixel" viewBox="0 0 ${width} ${rows.length}" role=${label ? 'img' : 'presentation'} aria-label=${label ?? ''} aria-hidden=${label ? 'false' : 'true'}>${rects}</svg>`;
}

export const ART = {
  computer: [
    '................',
    '.kkkkkkkkkkkkkk.',
    '.kwwwwwwwwwwwgk.',
    '.kwkkkkkkkkkwgk.',
    '.kwkbbbbbbbkwgk.',
    '.kwkbcbbbbbkwgk.',
    '.kwkbbcbbbbkwgk.',
    '.kwkbbbbbbbkwgk.',
    '.kwkkkkkkkkkwgk.',
    '.kwwwwwwwwwwwgk.',
    '.kggggggggggggk.',
    '.kkkkkkkkkkkkkk.',
    '......kggk......',
    '....kkkkkkkk....',
    '...kssssssssk...',
    '...kkkkkkkkkk...',
  ],
  info: [
    '...bbbbb...',
    '.bbbbwbbbb.',
    '.bbbbbbbbb.',
    'bbbbwwbbbbb',
    'bbbbbwbbbbb',
    'bbbbbwbbbbb',
    'bbbbbwbbbbb',
    '.bbbwwwbbb.',
    '.bbbbbbbbb.',
    '...bbbbb...',
  ],
  warning: [
    '.....k.....',
    '....kyk....',
    '...kykyk...',
    '...kykyk...',
    '..kyykyyk..',
    '..kyykyyk..',
    '.kyyyyyyyk.',
    '.kyyykyyyk.',
    'kyyyyyyyyyk',
    'kkkkkkkkkkk',
  ],
  critical: [
    '...rrrrr...',
    '.rrrrrrrrr.',
    '.rwwrrrwwr.',
    'rrrwwrwwrrr',
    'rrrrwwwrrrr',
    'rrrwwrwwrrr',
    '.rwwrrrwwr.',
    '.rrrrrrrrr.',
    '...rrrrr...',
  ],
  success: [
    '...GGGGG...',
    '.GGGGGGGGG.',
    '.GGGGGGGGw.',
    'GGGGGGGGwGG',
    'GGGGGGGwGGG',
    'GGwGGGwGGGG',
    'GGGwGwGGGGG',
    '.GGGwGGGGG.',
    '.GGGGGGGGG.',
    '...GGGGG...',
  ],
  trophy: [
    '.kkkkkkkkk.',
    'kkyyyyyyykk',
    'kykyywyykyk',
    'kykyywyykyk',
    '.kkyyyyykk.',
    '...kyyyk...',
    '....kyk....',
    '....kyk....',
    '...kkkkk...',
    '..kyyyyyk..',
    '..kkkkkkk..',
  ],
} as const;

export type Tone = 'info' | 'success' | 'warning' | 'critical';

let nextId = 0;

/** The decorative minimise, maximise and close boxes. They do nothing, as in a screenshot. */
export const windowControls = (): TemplateResult =>
  html`<span class="controls" aria-hidden="true"><span class="raised">_</span><span class="raised">□</span><span class="raised">×</span></span>`;

/** Text the design system shows itself, in the step's language. */
const TEXT: Record<string, Record<string, string>> = {
  en: { step: 'Step {n} of {m}' },
  sv: { step: 'Steg {n} av {m}' },
};

export function localText(el: Element, key: string, args: Record<string, string | number> = {}): string {
  const lang = (el.closest('[lang]')?.getAttribute('lang') ?? 'en').toLowerCase().split('-')[0]!;
  const template = TEXT[lang]?.[key] ?? TEXT.en![key] ?? key;
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(args[name] ?? `{${name}}`));
}

/** A step-level window: its heading takes focus when the step is shown. */
export abstract class RadStep extends LitElement {
  static override properties = {
    heading: { type: String },
    description: { type: String },
  };

  declare heading: string;
  declare description: string;

  constructor() {
    super();
    this.heading = '';
    this.description = '';
  }

  focusHeading(): void {
    this.renderRoot.querySelector<HTMLElement>('[data-heading]')?.focus();
  }

  protected titlebar(icon: readonly string[] = ART.computer): TemplateResult {
    return html`<div class="titlebar">
      ${pixelArt(icon)}
      <h1 data-heading tabindex="-1">${this.heading}</h1>
      ${windowControls()}
    </div>`;
  }
}

/** A wizard step: a step number and count draw a segmented progress meter. */
export abstract class RadWizardStep extends RadStep {
  static override properties = {
    ...RadStep.properties,
    step: { type: Number },
    steps: { type: Number },
  };

  declare step: number;
  declare steps: number;

  constructor() {
    super();
    this.step = 0;
    this.steps = 0;
  }

  protected progress(): TemplateResult | string {
    if (!(this.step > 0 && this.steps > 0)) return '';
    const label = localText(this, 'step', { n: this.step, m: this.steps });
    const filled = Math.round((this.step / this.steps) * 20);
    return html`<div class="progress">
      <span class="progress-label">${label}</span>
      <div class="meter sunken" role="progressbar" aria-label=${label} aria-valuemin="1" aria-valuemax=${this.steps} aria-valuenow=${this.step}>
        ${Array.from({ length: 20 }, (_, i) => html`<span class=${i < filled ? 'on' : ''}></span>`)}
      </div>
    </div>`;
  }

  /** The art panel on the left of a wizard. */
  protected panel(): TemplateResult {
    return html`<div class="panel" aria-hidden="true">${pixelArt(ART.computer)}</div>`;
  }
}

export const wizardStyles: CSSResult = css`
  .wizard {
    display: grid;
    grid-template-columns: 9rem 1fr;
    gap: 1.25rem;
  }
  .panel {
    display: grid;
    place-items: center;
    align-content: start;
    padding: 1.25rem 0.75rem;
    background:
      radial-gradient(circle at 30% 20%, #fff8 0 2px, transparent 3px),
      radial-gradient(circle at 75% 60%, #fff6 0 1px, transparent 2px),
      radial-gradient(circle at 20% 80%, #fff6 0 1px, transparent 2px),
      linear-gradient(180deg, var(--rad-title, #000080), var(--rad-desktop, #008080));
    box-shadow:
      inset 1px 1px var(--rad-shadow, #808080),
      inset -1px -1px var(--rad-highlight, #fff);
    min-height: 14rem;
  }
  .panel svg {
    width: 96px;
    height: auto;
  }
  .progress {
    display: grid;
    gap: 0.25rem;
    margin-bottom: 1rem;
  }
  .progress-label {
    font-size: 0.8125rem;
  }
  .meter {
    display: flex;
    gap: 2px;
    padding: 3px;
    height: 1.25rem;
  }
  .meter span {
    flex: 1;
  }
  .meter .on {
    background: var(--rad-selection, #000080);
  }
  @media (max-width: 34rem) {
    .wizard {
      grid-template-columns: 1fr;
    }
    .panel {
      display: none;
    }
  }
`;

/**
 * A labelled single-line input. The `value` attribute is the value to start from, such as one
 * entered before, and `error` shows a message from the server, such as a 422 field error.
 */
export abstract class RadField extends LitElement {
  static override properties = {
    name: { type: String, reflect: true },
    label: { type: String },
    hint: { type: String },
    required: { type: Boolean, reflect: true },
    error: { type: String, reflect: true },
    initialValue: { type: String, attribute: 'value' },
    shownError: { state: true },
  };

  declare name: string;
  declare label: string;
  declare hint: string;
  declare required: boolean;
  declare error: string;
  declare initialValue: string | null;
  protected declare shownError: string;
  protected current = '';
  protected readonly fieldId = `rad-field-${++nextId}`;

  constructor() {
    super();
    this.name = '';
    this.label = '';
    this.hint = '';
    this.required = false;
    this.error = '';
    this.initialValue = null;
    this.shownError = '';
  }

  get value(): string {
    return this.current;
  }

  set value(value: string) {
    this.current = value;
    const input = this.input();
    if (input) input.value = value;
    this.requestUpdate();
  }

  protected input(): HTMLInputElement | null {
    return this.renderRoot.querySelector('input');
  }

  checkValidity(): boolean {
    return this.input()?.checkValidity() ?? true;
  }

  /** Shows the problem, if any, under the field. */
  reportValidity(): boolean {
    const input = this.input();
    const valid = input?.checkValidity() ?? true;
    this.shownError = valid ? '' : input!.validationMessage;
    return valid;
  }

  override focus(options?: FocusOptions): void {
    this.input()?.focus(options);
  }

  protected get message(): string {
    return this.shownError || this.error;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has('initialValue') && this.initialValue !== null) this.current = this.initialValue;
  }

  protected override updated(): void {
    this.toggleAttribute('data-invalid', Boolean(this.message));
  }

  protected onInput(e: Event): void {
    this.current = (e.target as HTMLInputElement).value;
    // Typing clears the message: the server's, and a client one once the value is valid.
    if (this.error) this.error = '';
    if (this.shownError && this.checkValidity()) this.shownError = '';
  }
}
