// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/reader/sanitizer-host.tsx
// Responsibility:   Implements sanitizer-host.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createContext, type ReactNode, useCallback, useContext, useMemo, useRef } from 'react';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import {
  JobBoard,
  jobScript,
  parseAnswer,
  type SanitizeJob,
  type SanitizeResult,
  sanitizerPage,
} from './sanitizer-protocol';
import { SANITIZER_SCRIPT } from './sanitizer-script.generated';

export type Sanitize = (job: SanitizeJob) => Promise<SanitizeResult>;

const SanitizerContext = createContext<Sanitize | null>(null);

const TIMEOUT_MS = 15_000;
const PAGE = sanitizerPage(SANITIZER_SCRIPT);

/**
 * One hidden WebView that sanitises message HTML on a real DOM. Its page runs only our own script and has
 * no network; the message goes in as data and comes out as a finished document for the isolated reader.
 */
export function SanitizerHost({ children }: { children: ReactNode }) {
  const view = useRef<WebView>(null);
  const board = useMemo(() => new JobBoard(), []);
  const ready = useRef<Promise<void> | null>(null);
  const markReady = useRef<() => void>(() => undefined);
  ready.current ??= new Promise<void>((resolve) => {
    markReady.current = resolve;
  });

  const sanitize = useCallback<Sanitize>(
    async (job) => {
      await ready.current;
      const { id, result } = board.start();
      const timer = setTimeout(() => {
        board.expire(id);
      }, TIMEOUT_MS);
      view.current?.injectJavaScript(jobScript(id, job));
      try {
        return await result;
      } finally {
        clearTimeout(timer);
      }
    },
    [board],
  );

  const onMessage = useCallback(
    (event: WebViewMessageEvent) => {
      const answer = parseAnswer(event.nativeEvent.data);
      if (!answer) return;
      if ('ready' in answer) markReady.current();
      else board.answer(answer);
    },
    [board],
  );

  return (
    <SanitizerContext value={sanitize}>
      {children}
      <WebView
        ref={view}
        source={{ html: PAGE, baseUrl: 'about:blank' }}
        originWhitelist={['about:*']}
        javaScriptEnabled
        domStorageEnabled={false}
        allowFileAccess={false}
        cacheEnabled={false}
        onMessage={onMessage}
        onShouldStartLoadWithRequest={(request) => request.url.startsWith('about:')}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ position: 'absolute', width: 0, height: 0, opacity: 0 }}
        // The wrapper of the view grows (`flex: 1`) unless it is given a size: it took half of the screen of the app.
        containerStyle={{ position: 'absolute', width: 0, height: 0 }}
      />
    </SanitizerContext>
  );
}

export function useSanitizer(): Sanitize {
  const value = useContext(SanitizerContext);
  if (!value) throw new Error('useSanitizer must be used inside <SanitizerHost>');
  return value;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
