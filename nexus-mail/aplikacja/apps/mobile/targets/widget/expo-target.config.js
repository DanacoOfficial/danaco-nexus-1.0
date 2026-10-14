/** WidgetKit extension of Nexus Mail: the unread count on the home screen, read from the shared app group. */
/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: 'widget',
  name: 'UnreadMail',
  displayName: 'Nexus Mail',
  deploymentTarget: '17.0',
  frameworks: ['SwiftUI', 'WidgetKit'],
  entitlements: {
    'com.apple.security.application-groups': ['group.pl.danaco-core.nexus-mail'],
  },
};
