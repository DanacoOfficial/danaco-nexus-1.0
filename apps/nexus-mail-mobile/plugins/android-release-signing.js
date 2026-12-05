// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/plugins/android-release-signing.js
// Responsibility:   Implements android-release-signing.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Signs the Android release build with the upload key supplied by the build machine (Gradle properties, never
// files of the repository). Without the properties the release build stays signed with the debug key, so
// local builds keep working; stores accept only builds signed with the upload key.
const { withAppBuildGradle } = require('expo/config-plugins');

const RELEASE_SIGNING = `        release {
            if (project.hasProperty('DANACO_NEXUS_1_MAIL_UPLOAD_STORE_FILE')) {
                storeFile file(DANACO_NEXUS_1_MAIL_UPLOAD_STORE_FILE)
                storePassword DANACO_NEXUS_1_MAIL_UPLOAD_STORE_PASSWORD
                keyAlias DANACO_NEXUS_1_MAIL_UPLOAD_KEY_ALIAS
                keyPassword DANACO_NEXUS_1_MAIL_UPLOAD_KEY_PASSWORD
            }
        }
`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (mod) => {
    let gradle = mod.modResults.contents;
    if (gradle.includes('DANACO_NEXUS_1_MAIL_UPLOAD_STORE_FILE')) return mod;
    gradle = gradle.replace(/signingConfigs \{\n/, `signingConfigs {\n${RELEASE_SIGNING}`);
    gradle = gradle.replace(
      /(buildTypes \{[\s\S]*?release \{[\s\S]*?)signingConfig signingConfigs\.debug/,
      "$1signingConfig project.hasProperty('DANACO_NEXUS_1_MAIL_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug",
    );
    mod.modResults.contents = gradle;
    return mod;
  });
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
