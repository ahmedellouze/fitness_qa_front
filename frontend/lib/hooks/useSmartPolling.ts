import { useEffect, useRef, useState } from 'react';

/**
 * Hook de polling intelligent qui adapte la fréquence selon l'activité utilisateur
 *
 * @param interval - Intervalle de base en ms (ex: 30000 = 30s)
 * @param maxInterval - Intervalle max si inactif (ex: 120000 = 2min)
 * @param callback - Fonction à appeler périodiquement
 * @param enabled - Active/désactive le polling
 */
export function useSmartPolling(
  interval: number,
  maxInterval: number,
  callback: () => void | Promise<void>,
  enabled: boolean = true
) {
  const [currentInterval, setCurrentInterval] = useState(interval);
  const [activityLevel, setActivityLevel] = useState<'active' | 'normal' | 'inactive'>('normal');
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastActivityRef = useRef(Date.now());
  const activityTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Détecter l'activité utilisateur
  useEffect(() => {
    if (!enabled) return;

    const handleActivity = () => {
      lastActivityRef.current = Date.now();
      setActivityLevel('active');

      // Après 10 secondes d'inactivité, passer en mode normal
      if (activityTimeoutRef.current) {
        clearTimeout(activityTimeoutRef.current);
      }
      activityTimeoutRef.current = setTimeout(() => {
        setActivityLevel('normal');
      }, 10000); // 10 secondes
    };

    // Événements d'activité utilisateur
    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];
    events.forEach(event => {
      document.addEventListener(event, handleActivity, { passive: true });
    });

    return () => {
      events.forEach(event => {
        document.removeEventListener(event, handleActivity);
      });
      if (activityTimeoutRef.current) {
        clearTimeout(activityTimeoutRef.current);
      }
    };
  }, [enabled]);

  // Adapter l'intervalle selon l'activité
  useEffect(() => {
    if (!enabled) return;

    let newInterval: number;

    switch (activityLevel) {
      case 'active':
        newInterval = Math.min(interval * 0.33, 10000); // Max 10s si actif
        break;
      case 'normal':
        newInterval = interval; // Intervalle normal
        break;
      case 'inactive':
        newInterval = maxInterval; // Intervalle max si inactif
        break;
      default:
        newInterval = interval;
    }

    setCurrentInterval(newInterval);
  }, [activityLevel, interval, maxInterval, enabled]);

  // Passer en mode inactif après 2 minutes sans activité
  useEffect(() => {
    if (!enabled) return;

    const checkInactivity = () => {
      const timeSinceLastActivity = Date.now() - lastActivityRef.current;
      if (timeSinceLastActivity > 120000) { // 2 minutes
        setActivityLevel('inactive');
      }
    };

    const inactivityCheck = setInterval(checkInactivity, 30000); // Vérifier chaque 30s

    return () => clearInterval(inactivityCheck);
  }, [enabled]);

  // Gestion du polling
  useEffect(() => {
    if (!enabled || currentInterval <= 0) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    // Démarrer le polling
    intervalRef.current = setInterval(async () => {
      try {
        await callback();
      } catch (error) {
        console.error('Erreur lors du polling:', error);
      }
    }, currentInterval);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [currentInterval, callback, enabled]);

  // Nettoyage
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      if (activityTimeoutRef.current) {
        clearTimeout(activityTimeoutRef.current);
      }
    };
  }, []);

  return {
    currentInterval,
    activityLevel,
    isActive: enabled && intervalRef.current !== null
  };
}