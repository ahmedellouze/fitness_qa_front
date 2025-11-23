import { useEffect, useState, useCallback } from 'react';

/**
 * Hook qui gère le polling en fonction de la visibilité de l'onglet
 * Pause automatiquement le polling quand l'onglet n'est pas visible
 *
 * @param callback - Fonction à appeler à chaque intervalle
 * @param interval - Intervalle en ms
 * @param enabled - Active/désactive le polling
 */
export function useVisibilityPolling(
  callback: () => void | Promise<void>,
  interval: number,
  enabled: boolean = true
) {
  const [isVisible, setIsVisible] = useState(true);
  const [isActive, setIsActive] = useState(false);

  // Hook pour la visibilité de la page
  const usePageVisibility = () => {
    const [isVisible, setIsVisible] = useState(true);

    useEffect(() => {
      const handleVisibilityChange = () => {
        setIsVisible(!document.hidden);
      };

      document.addEventListener('visibilitychange', handleVisibilityChange);
      return () => {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      };
    }, []);

    return isVisible;
  };

  const pageVisible = usePageVisibility();

  // Mettre à jour l'état de visibilité
  useEffect(() => {
    setIsVisible(pageVisible);
  }, [pageVisible]);

  // Gestion du polling basé sur la visibilité
  useEffect(() => {
    if (!enabled) {
      setIsActive(false);
      return;
    }

    let intervalId: NodeJS.Timeout | null = null;

    if (isVisible) {
      // Démarrer le polling quand l'onglet est visible
      intervalId = setInterval(async () => {
        try {
          await callback();
        } catch (error) {
          console.error('Erreur lors du polling de visibilité:', error);
        }
      }, interval);
      setIsActive(true);
    } else {
      // Arrêter le polling quand l'onglet n'est pas visible
      setIsActive(false);
    }

    return () => {
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [isVisible, interval, callback, enabled]);

  return {
    isVisible,
    isActive,
    pageVisible
  };
}