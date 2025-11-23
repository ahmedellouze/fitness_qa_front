import { useEffect, useState, useCallback, useRef } from 'react';

/**
 * Hook qui gère le polling en fonction de la visibilité de l'onglet
 * Pause automatiquement le polling quand l'onglet n'est pas visible
 *
 * @param callback - Fonction à appeler à chaque poll
 * @param interval - Intervalle en ms (ex: 30000 = 30s)
 * @param enabled - Active/désactive le polling (défaut: true)
 */
export function useVisibilityPolling(
  callback: () => Promise<void>,
  interval: number,
  enabled: boolean = true
) {
  // SSR-safe: initialiser avec true par défaut
  const [isVisible, setIsVisible] = useState(true);
  const [lastPollTime, setLastPollTime] = useState<number>(Date.now());
  const [isClient, setIsClient] = useState(false);

  // Utiliser une ref pour éviter les recréations constantes
  const callbackRef = useRef(callback);

  // Mettre à jour la ref quand callback change
  callbackRef.current = callback;

  // Marquer qu'on est côté client
  useEffect(() => {
    setIsClient(true);
    // Mettre à jour l'état de visibilité une fois côté client
    if (typeof document !== 'undefined') {
      setIsVisible(!document.hidden);
    }
  }, []);

  // Détecter les changements de visibilité (côté client seulement)
  useEffect(() => {
    if (!isClient || typeof document === 'undefined') return;

    const handleVisibilityChange = () => {
      const nowVisible = !document.hidden;
      setIsVisible(nowVisible);

      if (nowVisible) {
        //console.log('👁️ Onglet visible - Polling activé');
        // Si l'onglet redevient visible après plus de 30s, poll immédiatement
        const timeSinceLastPoll = Date.now() - lastPollTime;
        if (timeSinceLastPoll > 30000) {
          callbackRef.current();
          setLastPollTime(Date.now());
        }
      } else {
        //console.log('😴 Onglet caché - Polling en pause');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [lastPollTime, isClient]); // Retirer callback des dépendances

  // Polling actif seulement si visible ET enabled
  useEffect(() => {
    if (!enabled || !isVisible) {
      return;
    }

    // Premier appel immédiat
    const initialPoll = async () => {
      await callbackRef.current();
      setLastPollTime(Date.now());
    };

    initialPoll();

    // Polling régulier
    const intervalId = setInterval(async () => {
      await callbackRef.current();
      setLastPollTime(Date.now());
    }, interval);

    return () => clearInterval(intervalId);
  }, [enabled, isVisible, interval]); // Retirer callback des dépendances

  return {
    isVisible,
    lastPollTime
  };
}

/**
 * Hook simplifié qui retourne juste l'état de visibilité
 */
export function usePageVisibility() {
  // SSR-safe: initialiser avec true par défaut
  const [isVisible, setIsVisible] = useState(true);
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
    // Mettre à jour l'état de visibilité une fois côté client
    if (typeof document !== 'undefined') {
      setIsVisible(!document.hidden);

      const handleVisibilityChange = () => {
        setIsVisible(!document.hidden);
      };

      document.addEventListener('visibilitychange', handleVisibilityChange);

      return () => {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      };
    }
  }, []);

  return isVisible;
}