import React, { useEffect, useRef } from 'react';
import './SettingsModal.css';

const ConfirmDialog = React.memo(function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    const result = dialog?.returnValue || '';
    if (dialog) {
      dialog.returnValue = '';
    }
    if (result === 'confirm') {
      onConfirm();
    } else {
      onCancel();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="cp-modal-dialog cp-confirm-dialog"
      aria-labelledby="confirm-dialog-title"
      onClose={handleClose}
    >
      {open && (
        <>
          <div className="cp-modal-header">
            <h1 id="confirm-dialog-title">{title}</h1>
            <button
              type="button"
              className="cp-modal-close"
              aria-label="Close confirmation"
              onClick={() => dialogRef.current?.close('cancel')}
            >
              ×
            </button>
          </div>
          <div className="cp-modal-body">
            <p className="cp-confirm-message">{message}</p>
            <form method="dialog" className="cp-confirm-actions">
              <button type="submit" value="cancel" className="cp-btn" autoFocus>
                {cancelLabel}
              </button>
              <button type="submit" value="confirm" className="cp-btn cp-btn-stop">
                {confirmLabel}
              </button>
            </form>
          </div>
        </>
      )}
    </dialog>
  );
}, (prev, next) => !prev.open && !next.open);

export default ConfirmDialog;
