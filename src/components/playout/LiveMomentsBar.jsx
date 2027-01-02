import React from 'react';

/**
 * Smart "Live Moments" Cue Suggestions Strip.
 * Strictly operator-confirmed — never auto-fires anything on air.
 */
const LiveMomentsBar = React.memo(function LiveMomentsBar({
  moments,
  onLoadTicker,
  onLoadStudio,
  onLoadSlab,
  onDismiss,
}) {
  if (!moments || moments.length === 0) return null;

  return (
    <div className="po-moments-bar" role="region" aria-label="Smart Live Moment Cue Suggestions">
      <span className="po-strip-tag is-moment">⚡ LIVE MOMENTS</span>
      <div className="po-moments-list">
        {moments.map((m) => (
          <div key={m.id} className={`po-moment-chip is-${m.severity || 'info'}`}>
            <span className="po-moment-badge">{m.badge}</span>
            <span className="po-moment-title">{m.title}</span>
            <div className="po-moment-actions">
              {m.studioAction && (
                <button
                  type="button"
                  className="po-moment-act-btn"
                  onClick={() => onLoadStudio(m.studioAction)}
                  title="Stage in Lower-Thirds Studio PVW"
                >
                  → L3 PVW
                </button>
              )}
              {m.slabAction && (
                <button
                  type="button"
                  className="po-moment-act-btn"
                  onClick={() => onLoadSlab(m.slabAction)}
                  title="Load into Side Slab Studio"
                >
                  → Slab
                </button>
              )}
              {m.tickerAction && (
                <button
                  type="button"
                  className="po-moment-act-btn"
                  onClick={() => onLoadTicker(m.tickerAction)}
                  title="Stage in Center Bottom Ticker PVW"
                >
                  → Ticker
                </button>
              )}
              <button
                type="button"
                className="po-moment-dismiss"
                onClick={() => onDismiss(m.id)}
                title="Dismiss suggestion"
                aria-label={`Dismiss ${m.title}`}
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
});

export default LiveMomentsBar;
