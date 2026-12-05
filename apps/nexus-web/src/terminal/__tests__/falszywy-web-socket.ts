// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/terminal/__tests__/falszywy-web-socket.ts
// Responsibility:   Implements falszywy-web-socket.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Fałszywy WebSocket do testów protokołu terminala.

export class FalszywyWebSocket {
  static instancje: FalszywyWebSocket[] = [];
  static wyczysc(): void {
    FalszywyWebSocket.instancje = [];
  }
  readonly url: string;
  readyState = 0;
  binaryType: BinaryType = "blob";
  wyslane: Array<string | Uint8Array> = [];
  zamkniecie: { kod?: number } | null = null;
  onopen: ((zdarzenie: Event) => void) | null = null;
  onmessage: ((zdarzenie: MessageEvent) => void) | null = null;
  onclose: ((zdarzenie: CloseEvent) => void) | null = null;
  onerror: ((zdarzenie: Event) => void) | null = null;

  constructor(url: string) {
    this.url = url;
    FalszywyWebSocket.instancje.push(this);
  }

  send(dane: string | Uint8Array): void {
    this.wyslane.push(dane);
  }

  close(kod?: number): void {
    this.zamkniecie = { kod };
    this.readyState = 3;
  }

  // --- strona serwera ---
  otworz(): void {
    this.readyState = 1;
    this.onopen?.(new Event("open"));
  }

  ramka(dane: object): void {
    this.onmessage?.({ data: JSON.stringify(dane) } as MessageEvent);
  }

  bajty(dane: number[] | Uint8Array): void {
    const bufor = new Uint8Array(dane).buffer;
    this.onmessage?.({ data: bufor } as MessageEvent);
  }

  zerwij(kod: number): void {
    this.readyState = 3;
    this.onclose?.({ code: kod } as CloseEvent);
  }

  get tekstowe(): Array<Record<string, unknown>> {
    return this.wyslane.filter((ramka): ramka is string => typeof ramka === "string").map((ramka) => JSON.parse(ramka));
  }

  get binarne(): Uint8Array[] {
    return this.wyslane.filter((ramka): ramka is Uint8Array => typeof ramka !== "string");
  }
}

export const GOTOWE = { typ: "gotowe", sesja: "11111111-1111-4111-8111-111111111111", limity: { terminale: 2, bezczynnosc_s: 900 } };

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
