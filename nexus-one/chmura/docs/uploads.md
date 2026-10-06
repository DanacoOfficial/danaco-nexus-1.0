# Upload plików (tus 1.0)

Nexus Cloud przyjmuje pliki protokołem [tus 1.0](https://tus.io/protocols/resumable-upload)
z rozszerzeniami Creation, Termination i Expiration (ADR-0024). Wymagany nagłówek
`Tus-Resumable: 1.0.0` i token `Authorization: Bearer` z `aud=cloud`, zakres `nexus.cloud`.
Żądania `OPTIONS` obsługuje warstwa CORS, dlatego nagłówki odkrywania (`Tus-Version`,
`Tus-Extension: creation,termination,expiration`, `Tus-Max-Size` — największe ciało jednego
`PATCH`) są dołączane do każdej odpowiedzi endpointów uploadu.

| Żądanie                   | Nagłówki                                                         | Odpowiedź                                                                                 |
| ------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `POST /v1/uploads`        | `Upload-Length`, `Upload-Metadata`                               | 201, `Location`, `Upload-Expires` (24 h)                                                  |
| `HEAD /v1/uploads/{id}`   | —                                                                | 200, `Upload-Offset`, `Upload-Length`                                                     |
| `PATCH /v1/uploads/{id}`  | `Upload-Offset`, `Content-Type: application/offset+octet-stream` | 204, `Upload-Offset`; po ostatnim fragmencie także `Nexus-Node-Id` albo `Nexus-Backup-Id` |
| `DELETE /v1/uploads/{id}` | —                                                                | 204; rezerwacja limitu zwolniona                                                          |

## Metadane (`Upload-Metadata`, wartości base64)

| Klucz                       | Znaczenie                                                     |
| --------------------------- | ------------------------------------------------------------- |
| `filename`                  | nazwa pliku (1–255 znaków, bez `/`, `\`, znaków sterujących)  |
| `filetype`                  | typ MIME (używany przy wyświetlaniu `inline`)                 |
| `parentId`                  | folder docelowy; brak = folder główny                         |
| `nodeId`                    | istniejący plik, który dostaje nową wersję                    |
| `kind`                      | `file` (domyślnie) albo `backup` — kopia profilu przeglądarki |
| `deviceName`, `profileName` | wymagane dla `kind=backup`                                    |

Plik o tej samej nazwie w folderze (bez względu na wielkość liter) dostaje nową wersję; plan
określa liczbę przechowywanych wersji. Kolizja z nazwą folderu nadaje plikowi nazwę
„nazwa (1)”. Długość z `Upload-Length` jest rezerwowana w limicie planu od chwili utworzenia.

## Błędy

| Kod                                | Status | Przyczyna                                                             |
| ---------------------------------- | ------ | --------------------------------------------------------------------- |
| `tus_version_unsupported`          | 412    | brak lub inna wartość `Tus-Resumable`                                 |
| `offset_mismatch`                  | 409    | `Upload-Offset` różny od stanu serwera (klient robi `HEAD` i wznawia) |
| `length_exceeded`                  | 413    | więcej bajtów niż `Upload-Length`                                     |
| `file_too_large`, `quota_exceeded` | 413    | limit planu                                                           |
| `unsupported_media_type`           | 415    | inny `Content-Type` fragmentu                                         |
