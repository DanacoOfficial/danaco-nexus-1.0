// Okno nakładkowe z podglądem pliku rozmowy: telefon i miejsca poza oknem roboczym
// (w oknie roboczym od 1024 px plik otwiera się w panelu obok rozmowy).

import type { FileInfo } from "../api";
import { PreviewModal } from "./PreviewModal";

export interface OknoPodgladuProps {
  file: FileInfo;
  onClose: () => void;
}

export function OknoPodgladu({ file, onClose }: OknoPodgladuProps) {
  return <PreviewModal file={file} onClose={onClose} />;
}
