import { useCallback } from 'react';
import { formatShotClock } from '../utils/clock';
import { compressLogoFile } from '../utils/image';

/**
 * Shared Settings action callbacks for Control Panel, Broadcast Panel, and Desktop Launcher.
 * Keeps field edits, team swaps, shot-clock tenths updates, and logo uploads consistent
 * across every operator surface without duplicating handlers.
 */
export function useSettingsActions(gameStateRef, sendPatch) {
  const handleFieldChange = useCallback(
    (e) => {
      const { name, value } = e.target;
      if (name.includes('.')) {
        const [team, field] = name.split('.');
        sendPatch({ [team]: { [field]: value } });
      } else {
        sendPatch({ [name]: value });
      }
    },
    [sendPatch],
  );

  const handleSwapTeams = useCallback(() => {
    const cur = gameStateRef.current;
    sendPatch({
      leftTeam: { ...cur.rightTeam },
      rightTeam: { ...cur.leftTeam },
    });
  }, [gameStateRef, sendPatch]);

  const handleShotClockTenthsModeChange = useCallback(
    (mode) => {
      const cur = gameStateRef.current;
      sendPatch({
        shotClockTenthsMode: mode,
        shotClock: formatShotClock(cur.shotClockMs, mode),
      });
    },
    [gameStateRef, sendPatch],
  );

  const handleLogoUpload = useCallback(
    async (target, eventOrFile) => {
      const isEvent = eventOrFile && typeof eventOrFile === 'object' && 'target' in eventOrFile;
      const file = isEvent ? eventOrFile.target?.files?.[0] : eventOrFile;
      if (isEvent && eventOrFile.target) {
        eventOrFile.target.value = '';
      }
      if (!file) return;

      try {
        const dataUrl = await compressLogoFile(file, 512);
        if (target === 'leftTeam' || target === 'rightTeam') {
          sendPatch({ [target]: { logo: dataUrl } });
        } else if (target === 'mainLogo') {
          sendPatch({ mainLogo: dataUrl });
        }
      } catch (err) {
        console.error('Failed to process logo upload:', err);
      }
    },
    [sendPatch],
  );

  const handleLogoReset = useCallback(
    (target) => {
      if (target === 'leftTeam' || target === 'rightTeam') {
        sendPatch({ [target]: { logo: null } });
      } else if (target === 'mainLogo') {
        sendPatch({ mainLogo: null });
      }
    },
    [sendPatch],
  );

  return {
    handleFieldChange,
    handleSwapTeams,
    handleShotClockTenthsModeChange,
    handleLogoUpload,
    handleLogoReset,
  };
}
