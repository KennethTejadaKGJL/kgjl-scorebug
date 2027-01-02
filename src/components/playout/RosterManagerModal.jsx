import React, { useEffect, useRef, useState } from 'react';
import { compressLogoFile } from '../../utils/image';
import {
  mergeRosters,
  parseRosterImport,
  removeRosterPlayer,
  upsertRosterPlayer,
} from '../../utils/rosterStore';
import AssetDropzone from './AssetDropzone';

/**
 * Native <dialog> Quick Team Roster Manager (Away & Home).
 * Persists in localStorage (`kgjl.teamRoster.v1`), supports inline player entry,
 * drag-and-drop headshots, and CSV / JSON bulk import & export.
 */
const RosterManagerModal = React.memo(function RosterManagerModal({
  open,
  onClose,
  roster,
  onChangeRoster,
  awayName = 'AWAY',
  homeName = 'HOME',
}) {
  const dialogRef = useRef(null);
  const [side, setSide] = useState('away');
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState({
    number: '',
    position: 'G',
    firstName: '',
    lastName: '',
    headshot: null,
  });
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState(null);
  const [showImport, setShowImport] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Safari light-dismiss fallback for <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return undefined;
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onDown = (e) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e) => {
      if (pressedOutside && isOutside(e)) dialog.close();
      pressedOutside = false;
    };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  const list = roster?.[side] || [];

  const resetDraft = () => {
    setEditingId(null);
    setDraft({ number: '', position: 'G', firstName: '', lastName: '', headshot: null });
  };

  const handleSavePlayer = (e) => {
    e.preventDefault();
    if (!draft.firstName.trim() && !draft.lastName.trim() && !draft.number.trim()) return;
    const next = upsertRosterPlayer(roster, side, {
      ...(editingId ? { id: editingId } : {}),
      ...draft,
    });
    onChangeRoster(next);
    resetDraft();
  };

  const handleHeadshotFile = async (file) => {
    try {
      const dataUrl = await compressLogoFile(file, 320);
      setDraft((prev) => ({ ...prev, headshot: dataUrl }));
    } catch {
      // Ignore invalid image
    }
  };

  const handleImportSubmit = () => {
    setImportError(null);
    try {
      const parsed = parseRosterImport(importText, side);
      if (parsed.away.length === 0 && parsed.home.length === 0) {
        setImportError('No players found. Use CSV (e.g. "7, F, Juan, Santos") or JSON.');
        return;
      }
      onChangeRoster(mergeRosters(roster, parsed));
      setImportText('');
      setShowImport(false);
    } catch (err) {
      setImportError(err?.message || 'Could not parse roster import.');
    }
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      setImportText(text);
      setShowImport(true);
    } catch {
      setImportError('Could not read uploaded file.');
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(roster, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kgjl-roster-${awayName}-${homeName}.json`.toLowerCase().replace(/[^a-z0-9.-]+/g, '-');
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <dialog
      ref={dialogRef}
      className="cp-modal-dialog po-roster-dialog"
      closedby="any"
      aria-labelledby="roster-modal-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
    >
      {open && (
        <>
          <div className="cp-modal-header cp-modal-header-tabbed">
            <div className="cp-modal-header-row">
              <h1 id="roster-modal-title">Quick Team Rosters</h1>
              <button
                type="button"
                className="cp-modal-close"
                aria-label="Close roster manager"
                onClick={() => dialogRef.current?.close()}
              >
                ×
              </button>
            </div>
            <div className="cp-tabs" role="tablist" aria-label="Team roster sides">
              <button
                type="button"
                role="tab"
                aria-selected={side === 'away'}
                className={`cp-tab-btn ${side === 'away' ? 'active' : ''}`}
                onClick={() => {
                  setSide('away');
                  resetDraft();
                }}
              >
                Away · {awayName} ({roster?.away?.length || 0})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={side === 'home'}
                className={`cp-tab-btn ${side === 'home' ? 'active' : ''}`}
                onClick={() => {
                  setSide('home');
                  resetDraft();
                }}
              >
                Home · {homeName} ({roster?.home?.length || 0})
              </button>
            </div>
          </div>

          <div className="cp-modal-body po-roster-body">
            {/* Inline Player Add / Edit Form */}
            <form className="po-roster-form" onSubmit={handleSavePlayer}>
              <div className="po-grid-6">
                <label className="po-field">
                  <span>#</span>
                  <input
                    className="po-input"
                    maxLength={6}
                    placeholder="23"
                    value={draft.number}
                    onChange={(e) => setDraft((p) => ({ ...p, number: e.target.value }))}
                  />
                </label>
                <label className="po-field">
                  <span>Pos</span>
                  <input
                    className="po-input"
                    maxLength={6}
                    placeholder="G"
                    value={draft.position}
                    onChange={(e) => setDraft((p) => ({ ...p, position: e.target.value }))}
                  />
                </label>
                <label className="po-field po-span-2">
                  <span>First Name</span>
                  <input
                    className="po-input"
                    maxLength={28}
                    placeholder="Juan"
                    value={draft.firstName}
                    onChange={(e) => setDraft((p) => ({ ...p, firstName: e.target.value }))}
                  />
                </label>
                <label className="po-field po-span-2">
                  <span>Last Name</span>
                  <input
                    className="po-input"
                    maxLength={28}
                    placeholder="Santos"
                    value={draft.lastName}
                    onChange={(e) => setDraft((p) => ({ ...p, lastName: e.target.value }))}
                  />
                </label>
              </div>
              <div className="po-roster-form-foot">
                <AssetDropzone
                  compact
                  label="Portrait PNG"
                  accept="image/*"
                  previewSrc={draft.headshot}
                  previewAlt="Player headshot"
                  clearLabel="✕"
                  onFile={handleHeadshotFile}
                  onClear={() => setDraft((p) => ({ ...p, headshot: null }))}
                />
                <div className="po-toolbar-actions">
                  {editingId && (
                    <button type="button" className="po-btn po-btn-sm" onClick={resetDraft}>
                      Cancel
                    </button>
                  )}
                  <button type="submit" className="po-btn po-btn-sm po-btn-primary">
                    {editingId ? '✓ Save Player' : '+ Add Player'}
                  </button>
                </div>
              </div>
            </form>

            {/* CSV / JSON Import & Export Toolbar */}
            <div className="po-roster-io-bar">
              <button
                type="button"
                className="po-btn po-btn-xs"
                onClick={() => setShowImport((v) => !v)}
              >
                {showImport ? 'Hide CSV / JSON Import' : '⬆ Paste CSV / JSON'}
              </button>
              <label className="po-btn po-btn-xs po-slab-file-btn">
                <span>📂 Load File</span>
                <input type="file" accept=".csv,.json,.txt" onChange={handleImportFile} />
              </label>
              <button
                type="button"
                className="po-btn po-btn-xs"
                onClick={handleExportJson}
                disabled={(roster?.away?.length || 0) + (roster?.home?.length || 0) === 0}
              >
                ⬇ Export JSON
              </button>
            </div>

            {showImport && (
              <div className="po-roster-import-box">
                <p className="po-ticker-hint">
                  CSV format: <code>7, F, Juan, Santos</code> (or <code>away, 7, F, Juan, Santos</code>)
                  or paste a JSON roster array/object.
                </p>
                {importError && (
                  <div className="po-slab-error" role="alert">
                    {importError}
                  </div>
                )}
                <textarea
                  className="po-input po-textarea"
                  rows={4}
                  placeholder={'7, F, Juan, Santos\n11, G, Marco, Reyes'}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                />
                <div className="po-toolbar-actions">
                  <button
                    type="button"
                    className="po-btn po-btn-xs po-btn-primary"
                    onClick={handleImportSubmit}
                  >
                    ✓ Merge into {side === 'away' ? awayName : homeName} Roster
                  </button>
                </div>
              </div>
            )}

            {/* Player List */}
            <div className="po-roster-list">
              {list.length === 0 ? (
                <p className="po-empty-hint">
                  No players saved for {side === 'away' ? awayName : homeName} yet. Add players
                  above or paste a CSV to unlock 1-click autofill in Lower-Thirds Studio &amp; Dual
                  Wings.
                </p>
              ) : (
                list.map((player) => (
                  <div key={player.id} className="po-roster-row">
                    <div className="po-roster-player-id">
                      {player.headshot ? (
                        <img src={player.headshot} alt="" className="po-roster-avatar" />
                      ) : (
                        <span className="po-roster-num">#{player.number || '—'}</span>
                      )}
                      <div>
                        <strong>
                          {player.number ? `#${player.number} ` : ''}
                          {`${player.firstName} ${player.lastName}`.trim() || 'Unnamed'}
                        </strong>
                        <span className="po-roster-pos">{player.position || '—'}</span>
                      </div>
                    </div>
                    <div className="po-toolbar-actions">
                      <button
                        type="button"
                        className="po-btn po-btn-xs"
                        onClick={() => {
                          setEditingId(player.id);
                          setDraft({
                            number: player.number || '',
                            position: player.position || '',
                            firstName: player.firstName || '',
                            lastName: player.lastName || '',
                            headshot: player.headshot || null,
                          });
                        }}
                      >
                        ✎ Edit
                      </button>
                      <button
                        type="button"
                        className="po-btn po-btn-xs po-btn-danger"
                        onClick={() => onChangeRoster(removeRosterPlayer(roster, side, player.id))}
                        aria-label={`Remove ${player.lastName || player.number}`}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </dialog>
  );
}, (prev, next) => !prev.open && !next.open);

export default RosterManagerModal;
