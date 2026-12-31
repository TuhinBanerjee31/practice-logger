import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Lightbox({ src, onClose }) {
  useEffect(() => {
    if (!src) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [src, onClose]);

  if (!src) return null;
  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label="Zoomed screenshot" onClick={onClose}>
      <button type="button" className="lightbox-close" onClick={onClose} aria-label="Close zoom">
        <X size={20} />
      </button>
      <img src={src} alt="Zoomed question screenshot" onClick={(e) => e.stopPropagation()} />
    </div>
  );
}
