import type { LitElement } from 'lit';
import '../src/index';

export async function mount<T extends LitElement>(markup: string): Promise<T> {
  const host = document.createElement('div');
  host.innerHTML = markup;
  document.body.append(host);
  const element = host.firstElementChild as T;
  await element.updateComplete;
  return element;
}

export const shadow = (element: Element) => element.shadowRoot!;

export function key(target: Element, keyName: string) {
  const event = new KeyboardEvent('keydown', {
    key: keyName,
    bubbles: true,
    composed: true,
    cancelable: true,
  });
  target.dispatchEvent(event);
  return event;
}
