import { CopyButton, FileList, FileRow, FileUpload } from "@bisel/react";
import { useEffect, useState } from "react";

/** Dropped, pasted or chosen. What can't be taken says why, by name. */
export function Upload() {
  return <FileUpload className="w-full max-w-md" accept=".pdf,image/*" maxSize={8_000_000} hint="PDF or images, up to 8 MB each" />;
}

/** Stands in for your server: a little more of each file every moment. */
function useUploads() {
  const [files, setFiles] = useState<File[]>([]);
  const [sent, setSent] = useState(new Map<File, number>());
  const busy = files.some((file) => (sent.get(file) ?? 0) < 100);
  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => setSent((now) => new Map(files.map((file, index) => [file, Math.min(100, (now.get(file) ?? 0) + 9 + ((index * 5) % 11))]))), 220);
    return () => clearInterval(timer);
  }, [files, busy]);
  return { files, setFiles, sent };
}

/** Sent as soon as they're chosen. Say how much of each is up, and at 100 its bar turns into a tick. */
export function Sending() {
  const { files, setFiles, sent } = useUploads();
  return <FileUpload className="w-full max-w-md" value={files} onValueChange={setFiles} progress={(file) => sent.get(file) ?? 0} hint="Drawings and photos" />;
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
