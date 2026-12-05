// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/reader/message-body.tsx
// Responsibility:   Implements message-body.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Alert } from 'react-native';
import { Linking } from 'react-native';
import { WebView } from 'react-native-webview';

export interface MessageBodyProps {
  /** The sanitised, isolated document of the message. */
  document: string;
  title: string;
  /** Wording of the confirmation before a link opens in the browser. */
  confirm: { title: (address: string) => string; open: string; cancel: string };
}

const SAFE_SCHEMES = /^(https?:|mailto:|tel:)/i;

/**
 * The body of a message in a WebView without JavaScript, without storage and without file access. Nothing
 * inside it can run code or reach the network except images that were allowed; a link is opened in the
 * system browser only after the person confirmed the address.
 */
export function MessageBody({ document, title, confirm }: MessageBodyProps) {
  return (
    <WebView
      accessibilityLabel={title}
      source={{ html: document, baseUrl: 'about:blank' }}
      originWhitelist={['about:*', 'data:*', 'https:*']}
      javaScriptEnabled={false}
      domStorageEnabled={false}
      allowFileAccess={false}
      allowsLinkPreview={false}
      cacheEnabled={false}
      incognito
      setSupportMultipleWindows={false}
      onShouldStartLoadWithRequest={(request) => {
        if (
          request.url === 'about:blank' ||
          request.url.startsWith('data:') ||
          request.url.startsWith('about:')
        )
          return true;
        if (SAFE_SCHEMES.test(request.url) && request.navigationType !== 'other') {
          Alert.alert(confirm.title(request.url), undefined, [
            { text: confirm.cancel, style: 'cancel' },
            { text: confirm.open, onPress: () => void Linking.openURL(request.url) },
          ]);
        }
        return false;
      }}
    />
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
