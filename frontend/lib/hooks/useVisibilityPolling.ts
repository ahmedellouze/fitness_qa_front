import { useEffect, useState, useCallback } from 'react';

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
  const [isVisible, setIsVisible] = useState(true); // Valeur par défaut côté serveur
  const [lastPollTime, setLastPollTime] = useState<number>(Date.now());

  // Détecter les changements de visibilité
  useEffect(() => {
    // Vérifier que document existe (côté client uniquement)
    if (typeof document === 'undefined') return;

    const handleVisibilityChange = () => {
      const nowVisible = !document.hidden;
      setIsVisible(nowVisible);

      if (nowVisible) {
        console.log('👁️ Onglet visible - Polling activé');
        // Si l'onglet redevient visible après plus de 30s, poll immédiatement
        const timeSinceLastPoll = Date.now() - lastPollTime;
        if (timeSinceLastPoll > 30000) {
          callback();
          setLastPollTime(Date.now());
        }
      } else {
        console.log('😴 Onglet caché - Polling en pause');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [callback, lastPollTime]);

  // Polling actif seulement si visible ET enabled
  useEffect(() => {
    if (!enabled || !isVisible) {
      return;
    }

    // Premier appel immédiat
    const initialPoll = async () => {
      await callback();
      setLastPollTime(Date.now());
    };

    initialPoll();

    // Polling régulier
    const intervalId = setInterval(async () => {
      await callback();
      setLastPollTime(Date.now());
    }, interval);

    return () => clearInterval(intervalId);
  }, [enabled, isVisible, callback, interval]);

  return {
    isVisible,
    lastPollTime
  };
}

/**
 * Hook simplifié qui retourne juste l'état de visibilité
 */
export function usePageVisibility() {
  const [isVisible, setIsVisible] = useState(true); // Valeur par défaut côté serveur

  useEffect(() => {
    // Vérifier que document existe (côté client uniquement)
    if (typeof document === 'undefined') return;

    const handleVisibilityChange = () => {
      setIsVisible(!document.hidden);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return isVisible;
}