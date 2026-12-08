import { env, stderr, stdout } from 'node:process';
import type { SkillMode } from './core/config.js';

// Use theme palette entries except for the focus highlight, which pairs white text with a dark teal background.
const styles = {
  brand: '1;36', title: '1', muted: '90', section: '1;94', focus: '1;97;48;5;23',
  success: '32', warning: '33', error: '31', key: '1;36',
  auto: '36', required: '33', manual: '94', disabled: '31',
} as const;
type Style = keyof typeof styles;

export const colorEnabled = (stream: { isTTY?: boolean }): boolean =>
  Boolean(stream.isTTY) && env.TERM !== 'dumb' && env.NO_COLOR === undefined;

/** Apply theme-aware ANSI styling only to a terminal that accepts it. */
export function paint(text: string, role: Style, enabled = colorEnabled(stdout)): string {
  return enabled && text ? '\x1b[' + styles[role] + 'm' + text + '\x1b[0m' : text;
}

export function modeLabel(mode: SkillMode | undefined): string {
  return paint(mode ?? '—', mode ?? 'muted');
}

/** Remove control characters from display-only external values such as project paths. */
export function terminalText(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, '?');
}

const segments = new Intl.Segmenter();
const sgr = /\x1b\[[\d;]+m/g;
const wide = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Extended_Pictographic}\p{Regional_Indicator}\uff01-\uff60]/u;

/** Measure terminal cells without counting SGR sequences or combining marks as separate cells. */
export function columns(text: string): number {
  return Array.from(segments.segment(text.replace(sgr, '')), ({ segment }) => wide.test(segment) ? 2 : 1)
    .reduce((total, width) => total + width, 0);
}

/** Clip without breaking graphemes or leaving the terminal in an active style. */
export function fit(text: string, width: number): string {
  if (columns(text) <= width) return text;
  const tokens = text.split(/(\x1b\[[\d;]+m)/);
  let result = '';
  let used = 0;
  for (const token of tokens) {
    if (token.startsWith('\x1b[')) {
      result += token;
      continue;
    }
    for (const { segment } of segments.segment(token)) {
      const size = wide.test(segment) ? 2 : 1;
      if (used + size >= width) return result + '…' + (result.includes('\x1b[') ? '\x1b[0m' : '');
      result += segment;
      used += size;
    }
  }
  return result;
}

export function commandTitle(title: string): void {
  if (stdout.isTTY) stdout.write(paint('◆ CodeRitual', 'brand') + '  ' + paint(title, 'title') + '\n');
}

export function terminalError(code: string, message: string): void {
  if (stderr.isTTY) {
    stderr.write(paint('× CodeRitual', 'error', colorEnabled(stderr)) + '  ' + terminalText(code) + '\n  ' + terminalText(message) + '\n');
  } else {
    stderr.write(JSON.stringify({ code, message }) + '\n');
  }
}
