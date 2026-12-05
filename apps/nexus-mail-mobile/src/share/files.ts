// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/share/files.ts
// Responsibility:   Implements files.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { type PickedFile, safeFileName } from '@nexus-mail/client-core';

/** Files chosen in the system document picker (copied to the cache so they can be read). */
export async function pickFiles(): Promise<PickedFile[]> {
  const result = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
  if (result.canceled) return [];
  return result.assets.map((asset) => ({
    path: asset.uri,
    name: asset.name,
    size: asset.size ?? 0,
    type: asset.mimeType,
  }));
}

/** Photos and videos chosen from the library. */
export async function pickPhotos(): Promise<PickedFile[]> {
  const result = await ImagePicker.launchImageLibraryAsync({ allowsMultipleSelection: true, quality: 1 });
  if (result.canceled) return [];
  return result.assets.map((asset, index) => ({
    path: asset.uri,
    name: asset.fileName ?? `photo-${String(index + 1)}.jpg`,
    size: asset.fileSize ?? 0,
    type: asset.mimeType,
  }));
}

export async function readFile(uri: string): Promise<Uint8Array> {
  return new Uint8Array(await new File(uri).arrayBuffer());
}

/** Writes downloaded bytes to the cache under a safe name and returns the file address, for the share sheet. */
export function saveToCache(name: string, bytes: Uint8Array): string {
  const file = new File(Paths.cache, safeFileName(name));
  file.create({ overwrite: true });
  file.write(bytes);
  return file.uri;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
