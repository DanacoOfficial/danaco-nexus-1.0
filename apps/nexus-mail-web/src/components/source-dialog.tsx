// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/source-dialog.tsx
// Responsibility:   Implements source-dialog.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { useEffect, useState } from 'react';
import type { MessageKey } from '../i18n/messages';
import { Dialog } from './dialog';

/** Largest part of the source shown; the rest is available through the `.eml` download. */
export const SOURCE_LIMIT = 200_000;

export interface SourceDialogProps {
  t: Record<MessageKey, string>;
  url: string;
  onClose: () => void;
}

/** The message exactly as received: headers and all parts, for checking where it came from. */
export function SourceDialog({ t, url, onClose }: SourceDialogProps) {
  const [text, setText] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(url, { headers: { 'x-requested-with': 'nexus' } })
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.text();
      })
      .then(
        (body) => {
          if (!cancelled) setText(body);
        },
        () => {
          if (!cancelled) setFailed(true);
        },
      );
    return () => {
      cancelled = true;
    };
  }, [url]);

  return (
    <Dialog title={t.viewSource} closeLabel={t.close} onClose={onClose} wide>
      {failed ? (
        <p role="alert" className="text-danger">
          {t.sourceFailed}
        </p>
      ) : text === null ? (
        <p role="status" className="text-muted">
          {t.loading}
        </p>
      ) : (
        <>
          <pre
            tabIndex={0}
            aria-label={t.viewSource}
            className="max-h-[60vh] overflow-auto rounded-lg border border-line bg-canvas p-3 font-mono text-sm whitespace-pre-wrap"
          >
            {text.slice(0, SOURCE_LIMIT)}
          </pre>
          {text.length > SOURCE_LIMIT ? <p className="text-muted">{t.sourceTruncated}</p> : null}
          <button
            type="button"
            className="self-start rounded-lg px-3 py-2 font-semibold text-accent hover:bg-hover"
            onClick={() => {
              navigator.clipboard.writeText(text).then(
                () => {
                  setCopied(true);
                },
                () => {
                  setFailed(true);
                },
              );
            }}
          >
            {copied ? t.copied : t.copy}
          </button>
        </>
      )}
    </Dialog>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
