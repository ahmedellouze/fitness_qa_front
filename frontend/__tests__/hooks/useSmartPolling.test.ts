import { renderHook, act } from '@testing-library/react'
import { useSmartPolling } from '@/lib/hooks/useSmartPolling'

// Mock de setTimeout/clearTimeout
jest.useFakeTimers()

describe('useSmartPolling', () => {
  let mockOnPoll: jest.Mock

  beforeEach(() => {
    mockOnPoll = jest.fn().mockResolvedValue(undefined)
    jest.clearAllMocks()
  })

  test('devrait démarrer avec les paramètres par défaut', () => {
    const { result } = renderHook(() =>
      useSmartPolling({
        interval: 30000,
        maxInterval: 120000,
        minInterval: 10000,
        enabled: true,
        onPoll: mockOnPoll,
      })
    )

    expect(result.current.isActive).toBe(true)
    expect(result.current.intervalSeconds).toBe(30)
  })

  test('devrait appeler onPoll immédiatement au montage', () => {
    renderHook(() =>
      useSmartPolling({
        interval: 30000,
        maxInterval: 120000,
        minInterval: 10000,
        enabled: true,
        onPoll: mockOnPoll,
      })
    )

    expect(mockOnPoll).toHaveBeenCalledTimes(1)
  })

  test('devrait respecter l\'intervalle minimum', () => {
    const { result } = renderHook(() =>
      useSmartPolling({
        interval: 10000, // 10s demandé
        maxInterval: 120000,
        minInterval: 30000, // 30s minimum
        enabled: true,
        onPoll: mockOnPoll,
      })
    )

    expect(result.current.intervalSeconds).toBe(30) // Devrait être 30s minimum
  })

  test('devrait s\'arrêter quand enabled=false', () => {
    const { rerender } = renderHook(
      ({ enabled }) =>
        useSmartPolling({
          interval: 30000,
          maxInterval: 120000,
          minInterval: 10000,
          enabled,
          onPoll: mockOnPoll,
        }),
      { initialProps: { enabled: true } }
    )

    expect(mockOnPoll).toHaveBeenCalledTimes(1)

    // Désactiver le polling
    rerender({ enabled: false })

    // Avancer le temps
    act(() => {
      jest.advanceTimersByTime(30000)
    })

    // onPoll ne devrait plus être appelé
    expect(mockOnPoll).toHaveBeenCalledTimes(1)
  })

  test('devrait appeler onPoll périodiquement', () => {
    renderHook(() =>
      useSmartPolling({
        interval: 5000, // 5 secondes pour le test
        maxInterval: 120000,
        minInterval: 1000,
        enabled: true,
        onPoll: mockOnPoll,
      })
    )

    expect(mockOnPoll).toHaveBeenCalledTimes(1)

    // Avancer le temps de 5 secondes
    act(() => {
      jest.advanceTimersByTime(5000)
    })

    expect(mockOnPoll).toHaveBeenCalledTimes(2)

    // Avancer encore 5 secondes
    act(() => {
      jest.advanceTimersByTime(5000)
    })

    expect(mockOnPoll).toHaveBeenCalledTimes(3)
  })

  test('devrait nettoyer les timers au démontage', () => {
    const { unmount } = renderHook(() =>
      useSmartPolling({
        interval: 30000,
        maxInterval: 120000,
        minInterval: 10000,
        enabled: true,
        onPoll: mockOnPoll,
      })
    )

    expect(mockOnPoll).toHaveBeenCalledTimes(1)

    unmount()

    // Avancer le temps après le démontage
    act(() => {
      jest.advanceTimersByTime(30000)
    })

    // onPoll ne devrait plus être appelé
    expect(mockOnPoll).toHaveBeenCalledTimes(1)
  })

  test('devrait gérer les erreurs dans onPoll', () => {
    const mockOnPollWithError = jest.fn().mockRejectedValue(new Error('Test error'))

    // Ne devrait pas throw
    expect(() => {
      renderHook(() =>
        useSmartPolling({
          interval: 30000,
          maxInterval: 120000,
          minInterval: 10000,
          enabled: true,
          onPoll: mockOnPollWithError,
        })
      )
    }).not.toThrow()

    // Avancer le temps pour déclencher le polling
    act(() => {
      jest.advanceTimersByTime(30000)
    })

    // Le hook devrait continuer à fonctionner malgré l'erreur
    expect(mockOnPollWithError).toHaveBeenCalledTimes(2)
  })
})