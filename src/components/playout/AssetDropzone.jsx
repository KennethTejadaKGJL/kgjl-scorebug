import React, { useState } from 'react';

/**
 * Reusable drag-and-drop + click image dropzone for Side Slab PNG/SVG artwork
 * and player headshots. Provides instant drag-over feedback, format check,
 * and preview thumbnail with one-click reset.
 */
const AssetDropzone = React.memo(function AssetDropzone({
  label = 'Drop PNG / SVG or click',
  accept = 'image/png,image/svg+xml,image/webp,image/jpeg,.svg,.png',
  previewSrc = null,
  previewAlt = 'Uploaded graphic',
  clearLabel = '✕ Clear',
  compact = false,
  onFile,
  onClear,
}) {
  const [dragging, setDragging] = useState(false);

  const handleFiles = (files) => {
    const file = files?.[0];
    if (!file) return;
    onFile?.(file);
  };

  return (
    <div
      className={`po-dropzone ${dragging ? 'is-dragover' : ''} ${compact ? 'is-compact' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        if (!dragging) setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setDragging(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer?.files);
      }}
    >
      <label className="po-dropzone-trigger">
        <span className="po-dropzone-text">
          {dragging ? '⬇ Release to upload' : previewSrc ? `✓ Replace (${label})` : `⬆ ${label}`}
        </span>
        <input
          type="file"
          accept={accept}
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </label>
      {previewSrc && (
        <div className="po-dropzone-preview">
          <img src={previewSrc} alt={previewAlt} className="po-slab-asset-thumb" />
          {onClear && (
            <button
              type="button"
              className="po-btn po-btn-xs po-btn-danger"
              onClick={onClear}
            >
              {clearLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
});

export default AssetDropzone;
