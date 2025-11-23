import { useEffect, useRef, useState } from 'react';

/**
 * Hook de polling intelligent qui adapte la fréquence selon l'activité utilisateur
 * 
 * @param interval - Intervalle de base en ms (ex: 30000 = 30s)
 * @param maxInterval - Intervalle max si inactif (ex: 120000 = 2min)
 * @param minInterval - Intervalle min si très actif (ex: 10000 = 10s)
 * @param onPoll - Fonction à appeler à chaque poll
 * @param enabled - Active/désactive le polling (défaut: true)
 */
interface SmartPollingOptions {
  interval: number;
  maxInterval: number;
  minInterval: number;
  onPoll: () => Promise<void>;
  enabled?: boolean;
}

export function useSmartPolling({
  interval,
  maxInterval,
  minInterval,
  onPoll,
  enabled = true
}: SmartPollingOptions) {
  const [isActive, setIsActive] = useState(true);
  const [currentInterval, setCurrentInterval] = useState(interval);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastActivityRef = useRef(Date.now());
  const isPollingRef = useRef(false);
  const onPollRef = useRef(onPoll);

  // Mettre à jour la ref quand onPoll change
  onPollRef.current = onPoll;

  // Détecter l'activité utilisateur
  useEffect(() => {
    if (!enabled) return;

    const handleActivity = () => {
      lastActivityRef.current = Date.now();
      setIsActive(true);
      
      // Réduire l'intervalle si l'utilisateur est actif
      if (currentInterval > minInterval) {
        setCurrentInterval(minInterval);
      }
    };

    // Événements indiquant que l'utilisateur est actif
    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    
    events.forEach(event => {
      window.addEventListener(event, handleActivity);
    });

    return () => {
      events.forEach(event => {
        window.removeEventListener(event, handleActivity);
      });
    };
  }, [enabled, currentInterval, minInterval]);

  // Vérifier l'inactivité toutes les 10 secondes
  useEffect(() => {
    if (!enabled) return;

    const checkInactivity = setInterval(() => {
      const timeSinceActivity = Date.now() - lastActivityRef.current;
      
      // Si inactif depuis plus de 2 minutes
      if (timeSinceActivity > 120000) {
        setIsActive(false);
        setCurrentInterval(maxInterval);
      }
      // Si inactif depuis 1 minute
      else if (timeSinceActivity > 60000) {
        setCurrentInterval(interval);
      }
      // Très actif
      else if (timeSinceActivity < 30000) {
        setCurrentInterval(minInterval);
      }
    }, 10000);

    return () => clearInterval(checkInactivity);
  }, [enabled, interval, maxInterval, minInterval]);

  // Polling intelligent
  useEffect(() => {
    if (!enabled) {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      return;
    }

    const poll = async () => {
      // Éviter les appels multiples simultanés
      if (isPollingRef.current) {
        //console.log('⏭️ Polling déjà en cours, skip...');
        timeoutRef.current = setTimeout(poll, currentInterval);
        return;
      }

      isPollingRef.current = true;

      try {
        await onPollRef.current();
      } catch (error) {
        //console.error('❌ Polling error:', error);
      } finally {
        isPollingRef.current = false;
      }

      // Planifier le prochain poll
      timeoutRef.current = setTimeout(poll, currentInterval);
    };

    // Premier poll après un court délai
    const initialTimeout = setTimeout(poll, 1000);

    return () => {
      clearTimeout(initialTimeout);
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [enabled, currentInterval]); // Garder seulement les vraies dépendances

  return { 
    isActive, 
    currentInterval,
    intervalSeconds: Math.round(currentInterval / 1000)
  };
}