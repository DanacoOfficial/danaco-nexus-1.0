// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/android/keystore_token_sealer.h"

#include <utility>

#include "base/android/jni_android.h"
#include "third_party/jni_zero/jni_zero.h"

// Must come after headers that declare FromJniType / ToJniType.
#include "nexus/browser/android/jni_headers/NexusKeystore_jni.h"

namespace nexus {

KeystoreTokenSealer::KeystoreTokenSealer() = default;

KeystoreTokenSealer::~KeystoreTokenSealer() = default;

void KeystoreTokenSealer::WhenReady(base::OnceClosure ready) {
  std::move(ready).Run();
}

bool KeystoreTokenSealer::IsReady() const {
  return true;
}

bool KeystoreTokenSealer::Seal(const std::string& plain, std::string* sealed) {
  std::string result =
      Java_NexusKeystore_seal(base::android::AttachCurrentThread(), plain);
  if (result.empty()) {
    return false;
  }
  *sealed = std::move(result);
  return true;
}

bool KeystoreTokenSealer::Unseal(const std::string& sealed,
                                 std::string* plain) {
  std::string result =
      Java_NexusKeystore_unseal(base::android::AttachCurrentThread(), sealed);
  if (result.empty()) {
    return false;
  }
  *plain = std::move(result);
  return true;
}

}  // namespace nexus

DEFINE_JNI(NexusKeystore)
