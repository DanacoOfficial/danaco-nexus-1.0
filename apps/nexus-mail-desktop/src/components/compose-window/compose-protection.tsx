// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/compose-window/compose-protection.tsx
// Responsibility:   Implements compose-protection.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useState } from 'react';
import { Select } from '@nexus-mail/design-system/web';
import type {
  ClientTranslator,
  ComposeSession,
  CryptoService,
  Protocol,
  RecipientKey,
} from '@nexus-mail/client-core';
import { parseAddressList } from '@nexus-mail/domain';

/**
 * The encryption and signature choices of one message (ADR-0096) with the state of the keys of its recipients.
 * A recipient without a key is named, because the message cannot be encrypted for them.
 */
export function ComposeProtection(props: {
  session: ComposeSession;
  service: CryptoService;
  translator: ClientTranslator;
}) {
  const { session, service, translator } = props;
  const t = translator.t;
  const chosen = session.fields.protection ?? { encrypt: false, sign: false, protocol: 'openpgp' as Protocol };
  const [recipients, setRecipients] = useState<RecipientKey[]>([]);
  const addresses = [session.fields.to, session.fields.cc, session.fields.bcc]
    .flatMap((text) => parseAddressList(text).valid.map((address) => address.email))
    .join(',');

  useEffect(() => {
    if (!chosen.encrypt || addresses === '') {
      setRecipients([]);
      return undefined;
    }
    let current = true;
    const timer = setTimeout(() => {
      service.recipientKeys(addresses.split(','), chosen.protocol).then(
        (found) => {
          if (current) setRecipients(found);
        },
        () => {
          if (current) setRecipients([]);
        },
      );
    }, 400);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [addresses, chosen.encrypt, chosen.protocol, service]);

  const update = (patch: Partial<typeof chosen>) => {
    session.update({ protection: { ...chosen, ...patch } });
  };
  const missingOwn = (chosen.encrypt || chosen.sign) && !service.snapshot().own.some((key) => key.protocol === chosen.protocol);

  return (
    <fieldset className="compose-window-options">
      <legend>{t('crypto.protocol')}</legend>
      <Select
        label={t('crypto.protocol')}
        value={chosen.protocol}
        options={[
          { value: 'openpgp', label: t('crypto.protocolOpenpgp') },
          { value: 'smime', label: t('crypto.protocolSmime') },
        ]}
        onChange={(event) => {
          update({ protocol: event.target.value as Protocol });
        }}
      />
      <label>
        <input
          type="checkbox"
          checked={chosen.encrypt}
          onChange={(event) => {
            update({ encrypt: event.target.checked });
          }}
        />{' '}
        {t('crypto.encrypt')}
      </label>{' '}
      <label>
        <input
          type="checkbox"
          checked={chosen.sign}
          onChange={(event) => {
            update({ sign: event.target.checked });
          }}
        />{' '}
        {t('crypto.sign')}
      </label>
      {missingOwn ? <p role="alert">{t('crypto.noOwnKey')}</p> : null}
      {chosen.encrypt ? (
        <>
          <ul>
            {recipients.map((entry) => (
              <li key={entry.email}>
                {entry.key
                  ? t('crypto.recipientReady', { address: entry.email })
                  : t('crypto.recipientMissing', { address: entry.email })}
              </li>
            ))}
          </ul>
          <p className="compose-window-hint">{t('crypto.draftNote')}</p>
        </>
      ) : null}
    </fieldset>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
