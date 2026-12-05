// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/_creative/http.ts
// Responsibility:   Implements http.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Zapytania JSON modułów twórczych (Strony, Obrazy, Tłumacz, Studio) i odpytywanie zadań w tle.

import { bladOdpowiedzi, bladPolaczenia, type FileInfo } from "../../api";
import { komunikatDlaKlienta, zglosSiec } from "../../errors";

const APP_HEADER = { "X-Nexus-Request": "1" };

export async function requestJson<T>(method: string, url: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      credentials: "same-origin",
      headers: body === undefined ? APP_HEADER : { ...APP_HEADER, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (blad) {
    throw bladPolaczenia(blad);
  }
  zglosSiec(true);
  if (!response.ok) throw await bladOdpowiedzi(response);
  return (await response.json()) as T;
}

export interface JobState {
  id: string;
  kind: string;
  status: "running" | "done" | "failed" | "cancelled";
  progress: string;
  error: string;
  result: { summary: string; files: FileInfo[]; data?: unknown } | null;
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new DOMException("Przerwano", "AbortError"));
    });
  });

/** Odpytuje stan zadania modułu aż do zakończenia; `onProgress` dostaje każdy stan pośredni. */
export async function waitForJob(
  base: string,
  job: JobState,
  onProgress: (state: JobState) => void,
  signal?: AbortSignal,
): Promise<JobState> {
  let state = job;
  let delay = 400;
  while (state.status === "running") {
    await sleep(delay, signal);
    state = await requestJson<JobState>("GET", `${base}/zadania/${job.id}`, undefined, signal);
    onProgress(state);
    delay = Math.min(delay * 1.4, 2500);
  }
  return state;
}

export function cancelJob(base: string, jobId: string): Promise<JobState> {
  return requestJson<JobState>("DELETE", `${base}/zadania/${jobId}`);
}

export function errorText(failure: unknown): string {
  return komunikatDlaKlienta(failure);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
