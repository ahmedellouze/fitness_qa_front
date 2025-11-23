# Documentation du Système de Polling et Marquage comme Lu

## Vue d'ensemble

Le système de polling et marquage comme lu est un mécanisme complexe qui gère la synchronisation en temps réel des messages dans les conversations entre coaches et trainees. Ce système assure une expérience utilisateur fluide tout en maintenant des performances optimales.

## Architecture Générale

### Composants Principaux

1. **Hooks de Polling**
   - `useSmartPolling` : Polling intelligent adaptatif
   - `useVisibilityPolling` : Polling basé sur la visibilité de l'onglet

2. **Composants UI**
   - `ConversationMessages` : Affichage des messages avec indicateurs de lecture
   - `MarkAsReadButton` : Bouton de marquage manuel
   - `PollingIndicator` : Indicateur visuel du statut de polling

3. **États et Logique**
   - `newMessageIds` : Set des IDs de messages non lus
   - `conversationClicked` : Indicateur d'interaction utilisateur
   - Fonctions de marquage automatique/manuel

## Système de Polling

### 1. Polling Intelligent (`useSmartPolling`)

#### Configuration
```typescript
const { isActive: isPollingActive, intervalSeconds } = useSmartPolling({
  interval: 30000,      // Intervalle par défaut (30s)
  minInterval: 30000,   // Intervalle minimum (30s)
  maxInterval: 120000,  // Intervalle maximum (2min)
  enabled: condition,   // Condition d'activation
  onPoll: callback      // Fonction appelée à chaque poll
})
```

#### Fonctionnement
- **Adaptation intelligente** : L'intervalle s'adapte selon l'activité utilisateur
- **Stabilisation** : Utilise `useRef` pour éviter les recréations infinies
- **Optimisation** : S'arrête automatiquement quand l'onglet n'est pas visible

#### États Internes
- `currentInterval` : Intervalle actuel calculé
- `isPollingRef` : Évite les appels simultanés
- `onPollRef` : Référence stable à la fonction callback

### 2. Polling de Visibilité (`useVisibilityPolling`)

#### Configuration
```typescript
const { isVisible } = useVisibilityPolling(
  callback,           // Fonction à exécuter
  interval,           // Intervalle en millisecondes
  enabled             // Condition d'activation
)
```

#### Fonctionnement
- **Détection de visibilité** : Utilise l'API `visibilitychange`
- **Pause automatique** : S'arrête quand l'onglet n'est pas visible
- **Reprise intelligente** : Reprend quand l'onglet redevient visible

## Système de Marquage comme Lu

### 1. Marquage Manuel

#### Composant `MarkAsReadButton`
```typescript
<MarkAsReadButton
  type="single"           // Type de marquage
  onMarkAsRead={callback} // Fonction appelée
  size="sm"              // Taille du bouton
  variant="outline"      // Style du bouton
/>
```

#### Fonctionnement
- **Apparition conditionnelle** : Visible seulement pour les messages non lus
- **Action immédiate** : Met à jour la base de données et l'état local
- **Feedback visuel** : Supprime l'indicateur de message non lu

### 2. Marquage Automatique

#### Logique de Déclenchement
```typescript
useEffect(() => {
  // Vérifier les messages non lus
  const unreadMessages = messages.filter(msg =>
    !msg.is_read_by_expert && msg.sender_id !== userData.id
  )

  if (unreadMessages.length > 0) {
    // Programmer le marquage automatique après interaction
    const timeoutId = setTimeout(() => {
      if (conversationClicked) {
        unreadMessages.forEach(msg => handleMarkMessageAsRead(msg.id))
      }
    }, 2000) // 2 secondes après le clic

    return () => clearTimeout(timeoutId)
  }
}, [messages, userData, conversationClicked])
```

#### Conditions de Déclenchement
1. **Messages non lus présents** : `!msg.is_read_by_expert`
2. **Messages de l'autre partie** : `msg.sender_id !== userData.id`
3. **Interaction utilisateur** : `conversationClicked === true`
4. **Délai d'attente** : 2 secondes après l'interaction

### 3. États de Lecture

#### Champs Base de Données
- `is_read_by_expert` : Lu par l'expert/coach
- `is_read_by_trainee` : Lu par le trainee

#### États Frontend
- `newMessageIds` : `Set<string>` des IDs non lus
- `conversationClicked` : Indicateur d'interaction récente

## Flux de Données

### 1. Chargement Initial

```
1. fetchConversationMessages()
   ↓
2. Récupération des messages avec statut de lecture
   ↓
3. Filtrage des messages non lus
   ↓
4. Mise à jour de newMessageIds
   ↓
5. Rendu avec indicateurs visuels
```

### 2. Polling Automatique

```
1. Intervalle de 30 secondes
   ↓
2. Vérification de visibilité d'onglet
   ↓
3. Exécution de fetchConversationMessages()
   ↓
4. Mise à jour des nouveaux messages
   ↓
5. Notification visuelle (optionnel)
```

### 3. Marquage comme Lu

```
1. Clic sur "Marquer comme lu" OU interaction + délai
   ↓
2. handleMarkMessageAsRead(messageId)
   ↓
3. Mise à jour base de données (is_read_by_*)
   ↓
4. Mise à jour état local (newMessageIds)
   ↓
5. Re-rendu sans indicateur
```

## Gestion des Performances

### 1. Optimisations de Polling

#### Évite les Boucles Infinies
- Utilisation de `useRef` pour stabiliser les callbacks
- Suppression des dépendances problématiques dans `useEffect`
- Gestion propre du cleanup des timers

#### Adaptation Contextuelle
- **Actif** : Intervalle de 30 secondes
- **Inactif** : Intervalle jusqu'à 2 minutes
- **Invisible** : Polling suspendu

### 2. Optimisations de Rendu

#### Mise à Jour Sélective
- `newMessageIds` comme `Set` pour recherches O(1)
- Re-rendus ciblés sur les changements d'état
- `messageFilesVersion` pour forcer les re-rendus de fichiers

#### Gestion Mémoire
- Cleanup automatique des timers
- Suppression des listeners d'événements
- Gestion des références pour éviter les fuites

## Debugging et Monitoring

### 1. Logs de Debug

#### Polling
```
🔄 [COACH] Polling optimisé - Rafraîchissement messages conversation {id}
🔄 [COACH] Polling visibilité - Rafraîchissement messages conversation {id}
```

#### Marquage comme Lu
```
📖 [AUTO-READ] Vérification des messages non lus...
👁️ Marquage automatique programmé de {count} messages comme lus
✅ Message {id} marqué comme lu
```

#### Indicateurs
```
🔔 [INDICATEUR] {count} messages marqués comme nouveaux
🗨️ ConversationMessages rendu avec: {messageCount, messageFilesCount}
```

### 2. États à Surveiller

#### Variables Clés
- `newMessageIds.size` : Nombre de messages non lus
- `isPollingActive` : Statut du polling intelligent
- `isVisible` : Visibilité de l'onglet
- `conversationClicked` : Interaction récente

#### Métriques de Performance
- Fréquence des polls
- Temps de réponse des requêtes
- Nombre de re-rendus

## Configuration et Personnalisation

### 1. Paramètres de Polling

```typescript
// Dans les pages coach/trainee
const POLLING_CONFIG = {
  defaultInterval: 30000,    // 30 secondes
  minInterval: 30000,        // Minimum 30 secondes
  maxInterval: 120000,       // Maximum 2 minutes
  autoReadDelay: 2000        // 2 secondes pour auto-read
}
```

### 2. Adaptation par Rôle

#### Coach (Expert)
- Marque `is_read_by_expert`
- Reçoit les messages des trainees
- Polling actif pendant les conversations

#### Trainee
- Marque `is_read_by_trainee`
- Reçoit les messages des coaches
- Marquage automatique après interaction

## Gestion des Erreurs

### 1. Erreurs de Réseau
- Retry automatique avec backoff
- Fallback vers l'état précédent
- Logging détaillé pour debug

### 2. Erreurs de Base de Données
- Validation des données avant mise à jour
- Rollback en cas d'échec
- Notification utilisateur silencieuse

### 3. Erreurs de Performance
- Détection des boucles infinies
- Circuit breaker pour polling défaillant
- Alertes de monitoring

## Évolutions Futures

### 1. Optimisations Possibles
- WebSocket pour temps réel instantané
- Service Worker pour polling en arrière-plan
- Cache intelligent des messages

### 2. Fonctionnalités Étendues
- Marquage de conversation entière
- Indicateurs de frappe en temps réel
- Notifications push natives

### 3. Métriques Avancées
- Taux de lecture des messages
- Temps de réponse moyen
- Satisfaction utilisateur

---

## Résumé des Flux

### Flux Normal d'Utilisation
1. **Ouverture de conversation** → Chargement initial + détection des non-lus
2. **Polling automatique** → Mise à jour en arrière-plan toutes les 30s
3. **Interaction utilisateur** → Activation du marquage automatique
4. **Marquage manuel** → Action immédiate sur demande
5. **Fermeture** → Cleanup automatique des ressources

### États du Système
- **Chargement** : Récupération initiale des données
- **Actif** : Polling et interactions normales
- **Inactif** : Polling ralenti ou suspendu
- **Erreur** : Tentatives de récupération avec fallback

Ce système assure une expérience utilisateur fluide tout en maintenant des performances optimales et une synchronisation fiable des états de lecture.