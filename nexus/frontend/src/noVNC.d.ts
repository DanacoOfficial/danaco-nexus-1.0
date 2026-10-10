// Typy używanej części klienta noVNC (@novnc/novnc nie dostarcza deklaracji).

declare module "@novnc/novnc" {
  export interface OpcjeRfb {
    shared?: boolean;
    credentials?: { username?: string; password?: string; target?: string };
    wsProtocols?: string[];
  }

  export default class RFB extends EventTarget {
    constructor(cel: HTMLElement, adres: string | WebSocket, opcje?: OpcjeRfb);
    viewOnly: boolean;
    scaleViewport: boolean;
    clipViewport: boolean;
    background: string;
    disconnect(): void;
  }
}
