import type { ReactNode } from 'react';
import dex from '../dex/dex.module.css';
import type { ExportContent } from './file';
import { useExport } from './useExport';

/** Downloads `content` as a file. */
export function ExportButton({
  content,
  main = false,
  children,
}: {
  content: ExportContent;
  /** The main action where it's shown. */
  main?: boolean;
  children: ReactNode;
}) {
  const download = useExport();
  return (
    <button
      type="button"
      className={main ? `${dex.chip} ${dex.chipOn}` : dex.chip}
      onClick={() => void download(content)}
    >
      {children}
    </button>
  );
}
