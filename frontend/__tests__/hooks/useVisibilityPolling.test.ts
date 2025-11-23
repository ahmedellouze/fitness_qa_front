import { renderHook, act } from '@testing-library/react'
import { useVisibilityPolling, usePageVisibility } from '@/lib/hooks/useVisibilityPolling'

// Mock de document
const mockDocument = {
  hidden: false,
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
}

Object.defineProperty(window, 'document', {
  value: mockDocument,
  writable: true,
})

describe('useVisibilityPolling', () => {
  let mockCallback: jest.Mock

  beforeEach(() => {
    mockCallback = jest.fn().mockResolvedValue(undefined)
    jest.clearAllMocks()
    // Reset document state
    mockDocument.hidden = false
  })

  test('devrait démarrer avec isVisible=true par défaut (SSR-safe)', () => {
    const { result } = renderHook(() =>
      useVisibilityPolling(mockCallback, 30000, true)
    )

    expect(result.current.isVisible).toBe(true)
  })

  test('devrait appeler callback immédiatement quand enabled=true', () => {
    renderHook(() =>
      useVisibilityPolling(mockCallback, 30000, true)
    )

    expect(mockCallback).toHaveBeenCalledTimes(1)
  })

  test('ne devrait pas appeler callback quand enabled=false', () => {
    renderHook(() =>
      useVisibilityPolling(mockCallback, 30000, false)
    )

    expect(mockCallback).toHaveBeenCalledTimes(0)
  })

  test('devrait gérer les changements de visibilité', () => {
    const { result } = renderHook(() =>
      useVisibilityPolling(mockCallback, 30000, true)
    )

    // Simuler le passage en arrière-plan
    act(() => {
      mockDocument.hidden = true
      // Déclencher l'événement
      const visibilityHandler = mockDocument.addEventListener.mock.calls.find(
        ([event]) => event === 'visibilitychange'
      )?.[1]
      if (visibilityHandler) {
        visibilityHandler()
      }
    })

    expect(result.current.isVisible).toBe(false)

    // Simuler le retour au premier plan
    act(() => {
      mockDocument.hidden = false
      const visibilityHandler = mockDocument.addEventListener.mock.calls.find(
        ([event]) => event === 'visibilitychange'
      )?.[1]
      if (visibilityHandler) {
        visibilityHandler()
      }
    })

    expect(result.current.isVisible).toBe(true)
  })

  test('devrait nettoyer les event listeners au démontage', () => {
    const { unmount } = renderHook(() =>
      useVisibilityPolling(mockCallback, 30000, true)
    )

    unmount()

    expect(mockDocument.removeEventListener).toHaveBeenCalledWith(
      'visibilitychange',
      expect.any(Function)
    )
  })

  test('devrait gérer les erreurs dans callback', () => {
    const mockCallbackWithError = jest.fn().mockRejectedValue(new Error('Test error'))

    expect(() => {
      renderHook(() =>
        useVisibilityPolling(mockCallbackWithError, 30000, true)
      )
    }).not.toThrow()

    // Le hook devrait continuer malgré l'erreur
    expect(mockCallbackWithError).toHaveBeenCalledTimes(1)
  })
})

describe('usePageVisibility', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockDocument.hidden = false
  })

  test('devrait retourner true par défaut (SSR-safe)', () => {
    const { result } = renderHook(() => usePageVisibility())

    expect(result.current).toBe(true)
  })

  test('devrait détecter les changements de visibilité', () => {
    const { result } = renderHook(() => usePageVisibility())

    // Simuler le passage en arrière-plan
    act(() => {
      mockDocument.hidden = true
      const visibilityHandler = mockDocument.addEventListener.mock.calls.find(
        ([event]) => event === 'visibilitychange'
      )?.[1]
      if (visibilityHandler) {
        visibilityHandler()
      }
    })

    expect(result.current).toBe(false)

    // Simuler le retour au premier plan
    act(() => {
      mockDocument.hidden = false
      const visibilityHandler = mockDocument.addEventListener.mock.calls.find(
        ([event]) => event === 'visibilitychange'
      )?.[1]
      if (visibilityHandler) {
        visibilityHandler()
      }
    })

    expect(result.current).toBe(true)
  })
})