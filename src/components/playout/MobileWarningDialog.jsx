import React, { useEffect, useRef } from 'react';

/**
 * Native <dialog> warning shown when opening /BroadcastPanel on a mobile phone,
 * portrait tablet, or narrow screen (< 1024px). Guides users to the mobile-ready
 * Control Panel while allowing an explicit session-scoped "Continue Anyway" override.
 */
const MobileWarningDialog = React.memo(function MobileWarningDialog({
  open,
  viewportWidth,
  viewportHeight,
  onContinueAnyway,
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

  const handleDialogClose = () => {
    if (open) onContinueAnyway();
  };

  return (
    <dialog
      ref={dialogRef}
      className="po-mobile-warn-dialog"
      closedby="closerequest"
      aria-labelledby="po-mobile-warn-title"
      aria-describedby="po-mobile-warn-desc"
      onClose={handleDialogClose}
    >
      <div className="po-mobile-warn-head">
        <span className="po-mobile-warn-badge" aria-hidden="true">
          ⚠ DESKTOP WORKSTATION
        </span>
      </div>

      <h1 id="po-mobile-warn-title" className="po-mobile-warn-title">
        Broadcast Panel Is Built for Desktop Screens
      </h1>

      <p id="po-mobile-warn-desc" className="po-mobile-warn-desc">
        The Broadcast Playout workstation (4-output Multi-Viewer, full-height Rundown Rail, and 4K
        Graphics Studio) requires a landscape desktop display and is not optimized for phones or
        narrow portrait screens. For mobile scorekeeping over LAN, use the Control Panel instead.
      </p>

      <div className="po-mobile-warn-meta" aria-label="Detected screen size">
        <span>
          Current screen:{' '}
          <strong>
            {viewportWidth} × {viewportHeight} px
          </strong>
        </span>
        <span>
          Recommended: <strong>1280px+ landscape</strong>
        </span>
      </div>

      <div className="po-mobile-warn-actions">
        <a href="/" className="po-btn po-btn-primary po-mobile-warn-btn" autoFocus>
          ← Open Mobile Control Panel
        </a>
        <button
          type="button"
          className="po-btn po-mobile-warn-btn"
          onClick={onContinueAnyway}
        >
          Continue Anyway
        </button>
      </div>
    </dialog>
  );
});

export default MobileWarningDialog;
