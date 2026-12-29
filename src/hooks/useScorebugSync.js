import { useState, useEffect, useRef, useCallback } from 'react';
import {
  createDefaultGameState,
  markHydrationSnapshot,
  mergeGameState,
} from '../constants/defaultState';

const BASE_RECONNECT_DELAY_MS = 500;
const MAX_RECONNECT_DELAY_MS = 5000;

export function useScorebugSync({ role = 'client', shouldCommitState } = {}) {
  const [gameState, setGameState] = useState(createDefaultGameState);
  const [connectionStatus, setConnectionStatus] = useState('connecting');

  const wsRef = useRef(null);
  const gameStateRef = useRef(gameState);
  const committedStateRef = useRef(gameState);
  const shouldCommitRef = useRef(shouldCommitState);
  const reconnectTimerRef = useRef(null);
  const reconnectAttemptRef = useRef(0);
  const unmountedRef = useRef(false);
  const kickedRef = useRef(false);

  useEffect(() => {
    shouldCommitRef.current = shouldCommitState;
  }, [shouldCommitState]);

  const sendRaw = useCallback((payload) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    unmountedRef.current = false;
    kickedRef.current = false;

    const getWsUrl = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const page = `${window.location.pathname}${window.location.search}` || '/';
      const params = new URLSearchParams({ role, page });
      return `${protocol}//${window.location.host}/sync?${params.toString()}`;
    };

    const connect = () => {
      if (unmountedRef.current || kickedRef.current) return;
      if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
        return;
      }

      let ws;
      try {
        ws = new WebSocket(getWsUrl());
      } catch {
        scheduleReconnect();
        return;
      }

      wsRef.current = ws;

      ws.onopen = () => {
        if (unmountedRef.current) {
          ws.close();
          return;
        }
        reconnectAttemptRef.current = 0;
        setConnectionStatus('connected');
        console.log(`Connected to sync server (${role})`);
        ws.send(JSON.stringify({ type: 'REQUEST_STATE' }));
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (!data || typeof data !== 'object') return;

          if (data.type === 'KICKED') {
            kickedRef.current = true;
            setConnectionStatus('disconnected');
            ws.close();
            return;
          }

          if (data.type === 'LOAD_STATE' && data.state) {
            const next = markHydrationSnapshot(mergeGameState(createDefaultGameState(), data.state));
            gameStateRef.current = next;
            committedStateRef.current = next;
            setGameState(next);
          } else if (data.type === 'RESET_STATE') {
            const next = markHydrationSnapshot(
              data.state
                ? mergeGameState(createDefaultGameState(), data.state)
                : createDefaultGameState(),
            );
            gameStateRef.current = next;
            committedStateRef.current = next;
            setGameState(next);
          } else if (!data.type) {
            const next = mergeGameState(gameStateRef.current, data);
            gameStateRef.current = next;
            if (!shouldCommitRef.current || shouldCommitRef.current(committedStateRef.current, next)) {
              committedStateRef.current = next;
              setGameState(next);
            }
          }
        } catch (e) {
          console.error('Failed to parse WS message', e);
        }
      };

      ws.onerror = () => {
        // Error will be followed by close event which handles reconnection
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (!unmountedRef.current && !kickedRef.current) {
          scheduleReconnect();
        }
      };
    };

    const scheduleReconnect = () => {
      if (unmountedRef.current || kickedRef.current || reconnectTimerRef.current) return;
      setConnectionStatus('reconnecting');
      const delay = Math.min(
        BASE_RECONNECT_DELAY_MS * Math.pow(2, reconnectAttemptRef.current),
        MAX_RECONNECT_DELAY_MS,
      );
      reconnectAttemptRef.current += 1;
      reconnectTimerRef.current = setTimeout(() => {
        reconnectTimerRef.current = null;
        connect();
      }, delay);
    };

    const handleWakeOrOnline = () => {
      if (document.visibilityState === 'hidden') return;
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'REQUEST_STATE' }));
      } else {
        if (reconnectTimerRef.current) {
          clearTimeout(reconnectTimerRef.current);
          reconnectTimerRef.current = null;
        }
        reconnectAttemptRef.current = 0;
        connect();
      }
    };

    connect();
    window.addEventListener('online', handleWakeOrOnline);
    document.addEventListener('visibilitychange', handleWakeOrOnline);

    return () => {
      unmountedRef.current = true;
      window.removeEventListener('online', handleWakeOrOnline);
      document.removeEventListener('visibilitychange', handleWakeOrOnline);
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [role]);

  const sendPatch = useCallback(
    (patch) => {
      if (!patch || typeof patch !== 'object') return;
      const next = mergeGameState(gameStateRef.current, patch);
      gameStateRef.current = next;
      committedStateRef.current = next;
      setGameState(next);
      sendRaw(patch);
    },
    [sendRaw],
  );

  const startGame = useCallback(() => {
    sendRaw({ type: 'SAVE_STATE', state: gameStateRef.current });
  }, [sendRaw]);

  const resetGame = useCallback(() => {
    sendRaw({ type: 'RESET_STATE' });
  }, [sendRaw]);

  const sendLogEvent = useCallback(
    (message) => {
      if (typeof message === 'string' && message.trim()) {
        sendRaw({ type: 'LOG_EVENT', message });
      }
    },
    [sendRaw],
  );

  return {
    gameState,
    gameStateRef,
    connectionStatus,
    sendPatch,
    startGame,
    resetGame,
    sendLogEvent,
  };
}
