// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/compose-protection.tsx
// Responsibility:   Implements compose-protection.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Chip, type NativeTheme, useStyles } from '@nexus-mail/design-system/native-ui';
import {
  type ClientTranslator,
  type ComposeSession,
  type CryptoService,
  type Protection,
  type Protocol,
  type RecipientKey,
} from '@nexus-mail/client-core';
import { useObservable } from '@nexus-mail/client-core/react';
import { parseAddressList } from '@nexus-mail/domain';

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize } = theme;
  return {
    box: { gap: space[2], paddingHorizontal: space[4], paddingBottom: space[2] },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    note: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    problem: { color: color.textDanger, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
  } as const;
}

const DEFAULT: Protection = { encrypt: false, sign: false, protocol: 'openpgp' };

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
  const styles = useStyles(createStyles);
  const chosen = session.fields.protection ?? DEFAULT;
  const keys = useObservable(service);
  const [found, setFound] = useState<RecipientKey[]>([]);
  const addresses = [session.fields.to, session.fields.cc, session.fields.bcc]
    .flatMap((text) => parseAddressList(text).valid.map((address) => address.email))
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

  const update = (patch: Partial<Protection>) => {
    session.update({ protection: { ...chosen, ...patch } });
  };
  const missingOwn = (chosen.encrypt || chosen.sign) && !keys.own.some((key) => key.protocol === chosen.protocol);

  return (
    <View style={styles.box}>
      <View style={styles.row}>
        <Chip
          title={t('crypto.encrypt')}
          selected={chosen.encrypt}
          onPress={() => {
            update({ encrypt: !chosen.encrypt });
          }}
        />
        <Chip
          title={t('crypto.sign')}
          selected={chosen.sign}
          onPress={() => {
            update({ sign: !chosen.sign });
          }}
        />
        {(['openpgp', 'smime'] as Protocol[]).map((protocol) => (
          <Chip
            key={protocol}
            title={protocol === 'openpgp' ? t('crypto.protocolOpenpgp') : t('crypto.protocolSmime')}
            selected={chosen.protocol === protocol}
            onPress={() => {
              update({ protocol });
            }}
          />
        ))}
      </View>
      {missingOwn ? (
        <Text style={styles.problem} accessibilityRole="alert">
          {t('crypto.noOwnKey')}
        </Text>
      ) : null}
      {chosen.encrypt
        ? found.map((entry) => (
            <Text key={entry.email} style={entry.key ? styles.note : styles.problem}>
              {entry.key
                ? t('crypto.recipientReady', { address: entry.email })
                : t('crypto.recipientMissing', { address: entry.email })}
            </Text>
          ))
        : null}
      {chosen.encrypt ? <Text style={styles.note}>{t('crypto.draftNote')}</Text> : null}
    </View>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
