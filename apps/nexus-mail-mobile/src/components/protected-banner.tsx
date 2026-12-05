// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/protected-banner.tsx
// Responsibility:   Implements protected-banner.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, type NativeTheme, useStyles } from '@nexus-mail/design-system/native-ui';
import {
  type ClientTranslator,
  describeError,
  type CryptoService,
  type MessageView,
  openMessageContent,
  type OpenedContent,
  type ProtectedIndex,
  signatureKey,
} from '@nexus-mail/client-core';
import type { MailApi } from '@nexus-mail/jmap-client';

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize } = theme;
  return {
    box: { gap: space[1], padding: space[3], backgroundColor: color.subtle },
    text: { color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    problem: { color: color.textDanger, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
  } as const;
}

/**
 * Shown above an encrypted or signed message: says so, and opens the content on this phone on request. Nothing is
 * decrypted until the person presses the button, and the result stays on this screen (ADR-0096).
 */
export function ProtectedBanner(props: {
  view: MessageView;
  service: CryptoService;
  mail: Pick<MailApi, 'rawMessage'>;
  /** Where the text of an opened encrypted message is remembered for the local search. */
  index: ProtectedIndex;
  translator: ClientTranslator;
  opened: OpenedContent | null;
  onOpened: (content: OpenedContent) => void;
}) {
  const { view, opened, translator } = props;
  const t = translator.t;
  const styles = useStyles(createStyles);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (view.encryption === 'none' && view.signature === null) return null;

  const protocol = view.encryption === 'smime' || view.signature === 'smime' ? 'smime' : 'openpgp';
  const name = protocol === 'smime' ? t('crypto.protocolSmime') : t('crypto.protocolOpenpgp');
  const signature = opened?.signature ?? null;
  const key = signature ? signatureKey(signature) : null;

  const open = () => {
    setBusy(true);
    setProblem(null);
    openMessageContent({ service: props.service, mail: props.mail, view, index: props.index })
      .then((content) => {
        if (content) props.onOpened(content);
      })
      .catch((error: unknown) => {
        const human = describeError(error);
        setProblem(t(human.key, human.params));
      })
      .finally(() => {
        setBusy(false);
      });
  };

  return (
    <View style={styles.box} accessibilityRole="summary">
      <Text style={styles.text}>
        {view.encryption !== 'none'
          ? t('crypto.encryptedBanner', { protocol: name })
          : t('crypto.signedBanner', { protocol: name })}
      </Text>
      {opened ? (
        <>
          {opened.encrypted ? <Text style={styles.text}>{t('crypto.decrypted')}</Text> : null}
          {key ? (
            <Text style={styles.text}>
              {t(key, { signer: signature?.signerEmail ? `: ${signature.signerEmail}` : '' })}
            </Text>
          ) : null}
          {signature?.differsFromSender ? <Text style={styles.problem}>{t('crypto.signatureDiffers')}</Text> : null}
          {signature?.chainUnchecked ? <Text style={styles.text}>{t('crypto.chainUnchecked')}</Text> : null}
        </>
      ) : (
        <Button
          title={view.encryption !== 'none' ? t('crypto.decrypt') : t('crypto.verifySignature')}
          size="sm"
          loading={busy}
          onPress={open}
        />
      )}
      {problem ? (
        <Text style={styles.problem} accessibilityRole="alert">
          {problem}
        </Text>
      ) : null}
    </View>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
