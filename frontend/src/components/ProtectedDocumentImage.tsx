import { useEffect, useState, type ImgHTMLAttributes } from 'react';
import { fetchDocumentImage } from '../services/api';

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
  documentId: string;
  storageKey: string;
};

export function ProtectedDocumentImage({ documentId, storageKey, alt, ...props }: Props) {
  const [image, setImage] = useState<{ key: string; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const key = documentId + ':' + storageKey;

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | null = null;
    setFailed(false);
    setImage(null);
    fetchDocumentImage(documentId, storageKey, controller.signal)
      .then(blob => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setImage({ key, url: objectUrl });
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [documentId, storageKey, key]);

  if (failed) return <p className="text-xs text-slate-500">Image unavailable.</p>;
  if (!image || image.key !== key) return <p className="text-xs text-slate-500">Loading image…</p>;
  return <img {...props} alt={alt} src={image.url} />;
}
