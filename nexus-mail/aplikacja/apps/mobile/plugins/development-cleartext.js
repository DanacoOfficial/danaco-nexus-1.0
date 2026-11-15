// Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
// Plain HTTP only in builds for the e2e stack.
const { withAndroidManifest } = require('expo/config-plugins');

const DEVELOPMENT_ADDRESS = /^http:\/\/(127\.0\.0\.1|localhost|10\.0\.2\.2)(:\d+)?(\/|$)/;

module.exports = function withDevelopmentCleartext(config) {
  if (!DEVELOPMENT_ADDRESS.test(process.env['EXPO_PUBLIC_NEXUS_URL'] ?? '')) return config;
  return withAndroidManifest(config, (mod) => {
    const application = mod.modResults.manifest.application?.[0];
    if (application) application.$['android:usesCleartextTraffic'] = 'true';
    return mod;
  });
};
