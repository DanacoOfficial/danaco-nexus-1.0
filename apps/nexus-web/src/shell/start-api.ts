// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/start-api.ts
// Responsibility:   Implements start-api.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Zapytania API powłoki: zadania w toku, powiadomienia push, urządzenia, pliki do pobrania.

import { apiRequest } from "../api";

export interface ActiveTask {
  run_id: string;
  conversation_id: string;
  title: string;
  mode: string;
  status: "queued" | "running";
  created_at: string;
  started_at: string | null;
  tool: string;
}

export interface PushKey {
  available: boolean;
  public_key: string;
  subscriptions: number;
}

export type DeviceKind = "android" | "desktop" | "rozszerzenie" | "inne";
/** Rodzaj na liście połączonych: klucz urządzenia albo przeglądarka Nexus One zalogowana kontem (OIDC). */
export type ConnectedKind = DeviceKind | "nexus-one";

export interface Device {
  id: string;
  name: string;
  kind: ConnectedKind;
  created_at: string;
  last_used_at: string | null;
  /** Termin ważności klucza; brak, gdy instalacja wydaje klucze bez terminu. */
  expires_at?: string | null;
  /** Termin klucza minął — serwer odrzuca go kodem 401, trzeba wydać nowy. */
  expired?: boolean;
  /** Zakresy klucza (na przykład „czat”, „rozszerzenie”). */
  scope?: string[];
  revoked: boolean;
  /** Cofnięcie wyloguje też okno aplikacji, które założyło klucz (telefon, Nexus Desktop). */
  wylogowuje_okno?: boolean;
}

export interface DownloadInfo {
  name: string;
  label: string;
  available: boolean;
  size?: number;
  updated_at?: string;
  sha256?: string;
}

/** Stan przebiegu z `GET /api/runs/{id}`. */
export type StatusZadania = "queued" | "running" | "done" | "failed" | "cancelled";

export const startApi = {
  runStatus: (runId: string) => apiRequest<{ status: StatusZadania }>("GET", `/api/runs/${runId}`),
  activeTasks: () => apiRequest<ActiveTask[]>("GET", "/api/w-progress"),
  pushKey: () => apiRequest<PushKey>("GET", "/api/push/key"),
  pushSubscribe: (subscription: PushSubscriptionJSON, name: string) =>
    apiRequest<{ ok: boolean }>("POST", "/api/push/subscriptions", { ...subscription, name }),
  pushUnsubscribe: (endpoint: string) => apiRequest<{ ok: boolean }>("POST", "/api/push/unsubscribe", { endpoint }),
  pushTest: () => apiRequest<{ sent: number; removed: number; failed: number }>("POST", "/api/push/test"),
  devices: () => apiRequest<Device[]>("GET", "/api/devices"),
  // Klucz z modułu Sprzęt jest dla innego urządzenia: serwer nie wiąże go z sesją tego okna,
  // więc jego cofnięcie nie wyloguje przeglądarki, która go wydała.
  createDevice: (name: string, kind: DeviceKind) =>
    apiRequest<Device & { kind: DeviceKind; token: string }>("POST", "/api/devices", { name, kind, dla_innego_urzadzenia: true }),
  nexusOne: () => apiRequest<{ polaczony: boolean }>("GET", "/api/devices/nexus-one"),
  revokeDevice: (id: string) => apiRequest<{ ok: boolean }>("DELETE", `/api/devices/${id}`),
};

/** Instalatory, bez logowania. */
export async function fetchDownloads(): Promise<DownloadInfo[]> {
  const response = await fetch("/download", { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as DownloadInfo[];
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
