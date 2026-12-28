import React from 'react';
import { useScorebugSync } from './hooks/useScorebugSync';
import { ScoreboardUI } from './components/ScoreboardUI';

export default function Overlay() {
  const { gameState } = useScorebugSync({ role: 'Overlay' });
  return <ScoreboardUI gameState={gameState} />;
}
