// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/compose-protection.tsx
// Responsibility:   Implements compose-protection.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import type { ClientTranslator, CryptoService, Protection, Protocol, RecipientKey } from '@nexus-mail/client-core';
import { parseAddressList } from '@nexus-mail/domain';
import { useEffect, useState, useSyncExternalStore } from 'react';

const DEFAULT: Protection = { encrypt: false, sign: false, protocol: 'openpgp' };

/**
 * The encryption and signature choices of one message (ADR-0096) with the state of the keys of its recipients.
 * A recipient without a key is named, because the message cannot be encrypted for them.
 */
export function ComposeProtection(props: {
  translator: ClientTranslator;
  service: CryptoService;
  protection: Protection | undefined;
  recipients: string;
  onChange: (protection: Protection) => void;
}) {
  const { translator, service, recipients } = props;
  const t = translator.t;
  const chosen = props.protection ?? DEFAULT;
  const keys = useSyncExternalStore(service.subscribe, service.snapshot, service.snapshot);
  const [found, setFound] = useState<RecipientKey[]>([]);
  const addresses = parseAddressList(recipients)
    .valid.map((address) => address.email)
    .join(',');

  useEffect(() => {
    if (!chosen.encrypt || addresses === '') {
      setFound([]);
      return undefined;
    }
    let current = true;
    const timer = setTimeout(() => {
      service.recipientKeys(addresses.split(','), chosen.protocol).then(
        (result) => {
          if (current) setFound(result);
        },
        () => {
          if (current) setFound([]);
        },
      );
    }, 400);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [addresses, chosen.encrypt, chosen.protocol, service]);

  const missingOwn = (chosen.encrypt || chosen.sign) && !keys.own.some((key) => key.protocol === chosen.protocol);

  return (
    <fieldset className="flex flex-col gap-2 rounded-lg bg-subtle p-3">
      <legend className="px-1 text-muted">{t('crypto.protocol')}</legend>
      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label={t('crypto.protocol')}
          className="rounded-lg border border-line bg-canvas px-3 py-2"
          value={chosen.protocol}
          onChange={(event) => {
            props.onChange({ ...chosen, protocol: event.target.value as Protocol });
          }}
        >
          <option value="openpgp">{t('crypto.protocolOpenpgp')}</option>
          <option value="smime">{t('crypto.protocolSmime')}</option>
        </select>
        <label className="flex items-center gap-1">
          <input
            type="checkbox"
            checked={chosen.encrypt}
            onChange={(event) => {
              props.onChange({ ...chosen, encrypt: event.target.checked });
            }}
          />
          {t('crypto.encrypt')}
        </label>
        <label className="flex items-center gap-1">
          <input
            type="checkbox"
            checked={chosen.sign}
            onChange={(event) => {
              props.onChange({ ...chosen, sign: event.target.checked });
            }}
          />
          {t('crypto.sign')}
        </label>
      </div>
      {missingOwn ? (
        <p role="alert" className="text-danger">
          {t('crypto.noOwnKey')}
        </p>
      ) : null}
      {chosen.encrypt ? (
        <>
          <ul>
            {found.map((entry) => (
              <li key={entry.email} className={entry.key ? 'text-muted' : 'text-danger'}>
                {entry.key
                  ? t('crypto.recipientReady', { address: entry.email })
                  : t('crypto.recipientMissing', { address: entry.email })}
              </li>
            ))}
          </ul>
          <p className="text-muted">{t('crypto.draftNote')}</p>
        </>
      ) : null}
    </fieldset>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
