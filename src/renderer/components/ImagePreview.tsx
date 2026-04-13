import React from 'react';
import { useAppStore } from '../stores/app-store';

export default function ImagePreview() {
  const { showImagePreview, setShowImagePreview } = useAppStore();

  if (!showImagePreview) return null;

  return (
    <div
      className="image-preview-overlay"
      onClick={() => setShowImagePreview(null)}
    >
      <img
        src={showImagePreview}
        alt="Preview"
        onClick={(e) => e.stopPropagation()}
        style={{ cursor: 'default' }}
      />
    </div>
  );
}
