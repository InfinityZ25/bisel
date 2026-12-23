import { CopyButton, FileList, FileRow, FileUpload } from "bisel";

/** Dropped, pasted or chosen. What can't be taken says why, by name. */
export function Upload() {
  return <FileUpload className="w-full max-w-md" accept=".pdf,image/*" maxSize={8_000_000} hint="PDF or images, up to 8 MB each" />;
}

/** Files in a list. A long name loses its middle, never the end that tells two versions apart. */
export function List() {
  return (
    <FileList label="Drawings" className="w-full max-w-md">
      <FileRow name="Alder dining table, seats eight, drawn for Pilar Soto, revision 04.pdf" size={1_840_000} note="Maren, yesterday" href="#list" />
      <FileRow name="Cut list.xlsx" size={24_600} actions={<CopyButton value="https://example.com/cut-list" label="Copy the link" />} />
      <FileRow name="Grain, left board.heic" size={6_120_000} progress={62} onRemove={() => {}} />
    </FileList>
  );
}
