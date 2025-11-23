import { render } from '@testing-library/react'
import { PollingIndicator, PollingIndicatorCompact } from '@/components/polling/PollingIndicator'

describe('PollingIndicator', () => {
  test('devrait afficher "Actif" quand isActive=true et isVisible=true', () => {
    const { getByText } = render(
      <PollingIndicator
        isActive={true}
        intervalSeconds={30}
        isVisible={true}
      />
    )

    expect(getByText('Actif')).toBeTruthy()
    expect(getByText('30s')).toBeTruthy()
  })

  test('devrait afficher "Ralenti" quand isActive=false et isVisible=true', () => {
    const { getByText } = render(
      <PollingIndicator
        isActive={false}
        intervalSeconds={120}
        isVisible={true}
      />
    )

    expect(getByText('Ralenti')).toBeTruthy()
    expect(getByText('120s')).toBeTruthy()
  })

  test('devrait afficher "Onglet inactif" quand isVisible=false', () => {
    const { getByText } = render(
      <PollingIndicator
        isActive={true}
        intervalSeconds={30}
        isVisible={false}
      />
    )

    expect(getByText('Onglet inactif')).toBeTruthy()
    expect(getByText('30s')).toBeTruthy()
  })

  test('devrait avoir la bonne couleur pour chaque état', () => {
    const { rerender, getByText } = render(
      <PollingIndicator
        isActive={true}
        intervalSeconds={30}
        isVisible={true}
      />
    )

    // Actif et visible = vert
    expect(getByText('Actif').previousElementSibling?.className).toContain('bg-green-500')

    rerender(
      <PollingIndicator
        isActive={false}
        intervalSeconds={30}
        isVisible={true}
      />
    )

    // Inactif mais visible = jaune
    expect(getByText('Ralenti').previousElementSibling?.className).toContain('bg-yellow-500')

    rerender(
      <PollingIndicator
        isActive={true}
        intervalSeconds={30}
        isVisible={false}
      />
    )

    // Visible = false = gris
    expect(getByText('Onglet inactif').previousElementSibling?.className).toContain('bg-gray-500')
  })

  test('devrait accepter une classe CSS personnalisée', () => {
    const { getByText } = render(
      <PollingIndicator
        isActive={true}
        intervalSeconds={30}
        isVisible={true}
        className="custom-class"
      />
    )

    const container = getByText('Actif').closest('div')
    expect(container?.className).toContain('custom-class')
  })
})

describe('PollingIndicatorCompact', () => {
  test('devrait afficher l\'intervalle avec la bonne couleur', () => {
    const { rerender, getByText } = render(
      <PollingIndicatorCompact
        isActive={true}
        intervalSeconds={30}
      />
    )

    expect(getByText('30s')).toBeTruthy()
    // Cercle vert pour actif
    expect(document.querySelector('.bg-green-500')).toBeTruthy()

    rerender(
      <PollingIndicatorCompact
        isActive={false}
        intervalSeconds={120}
      />
    )

    expect(getByText('120s')).toBeTruthy()
    // Cercle jaune pour inactif
    expect(document.querySelector('.bg-yellow-500')).toBeTruthy()
  })

  test('devrait avoir une taille compacte', () => {
    const { getByText } = render(
      <PollingIndicatorCompact
        isActive={true}
        intervalSeconds={30}
      />
    )

    const container = getByText('30s').closest('div')
    expect(container?.className).toContain('text-xs')
    expect(container?.className).toContain('text-gray-500')

    // Le cercle devrait être petit (w-1.5 h-1.5)
    const circle = document.querySelector('.w-1.5')
    expect(circle).toBeTruthy()
  })
})