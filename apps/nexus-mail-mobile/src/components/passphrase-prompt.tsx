// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/passphrase-prompt.tsx
// Responsibility:   Implements passphrase-prompt.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useState } from 'react';
import { Button, Dialog, Input } from '@nexus-mail/design-system/native-ui';
import type { ClientTranslator, OwnKey } from '@nexus-mail/client-core';
import { setPassphraseHandler } from '../runtime/crypto';

interface Pending {
  key: OwnKey;
  answer: (passphrase: string | null) => void;
}

/**
 * Asks for the passphrase of a key when an operation needs it (ADR-0097). Mounted once at the root of the app; the
 * passphrase goes straight to the encryption service and is not kept here.
 */
export function PassphrasePrompt({ translator }: { translator: ClientTranslator }) {
  const t = translator.t;
  const [pending, setPending] = useState<Pending | null>(null);
  const [value, setValue] = useState('');

  useEffect(() => {
    setPassphraseHandler(
      (key) =>
        new Promise<string | null>((resolve) => {
          setValue('');
          setPending({ key, answer: resolve });
        }),
    );
    return () => {
      setPassphraseHandler(null);
    };
  }, []);

  const finish = (passphrase: string | null) => {
    pending?.answer(passphrase);
    setPending(null);
    setValue('');
  };

  return (
    <Dialog
      visible={pending !== null}
      onClose={() => {
        finish(null);
      }}
      title={t('crypto.passphrasePrompt', { name: pending?.key.emails[0] ?? pending?.key.name ?? '' })}
      closeLabel={t('actions.close')}
      dismissOnBackdrop={false}
      footer={
        <>
          <Button
            title={t('actions.cancel')}
            onPress={() => {
              finish(null);
            }}
          />
          <Button
            title={t('crypto.unlock')}
            variant="primary"
            onPress={() => {
              if (value !== '') finish(value);
            }}
          />
        </>
      }
    >
      <Input
        label={t('crypto.generatePassphrase')}
        value={value}
        secureTextEntry
        autoCapitalize="none"
        onChangeText={setValue}
        onSubmitEditing={() => {
          if (value !== '') finish(value);
        }}
      />
    </Dialog>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
