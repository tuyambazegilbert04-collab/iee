// Run from the reference page's DevTools console at each target viewport.
export async function checkDesignSystem() {
  const checks: string[] = []
  function expect(condition: boolean, label: string) {
    if (!condition) throw new Error(label)
    checks.push(label)
  }
  function find(selector: string) {
    const element = document.querySelector<HTMLElement>(selector)
    if (!element) throw new Error(`Missing fixture: ${selector}`)
    return element
  }

  const navy = '#surface-regression'
  const light = `${navy} .ds-content-panel[data-surface="muted"]`
  const innerNavy = `${light} .ds-content-panel[data-surface="navy"]`
  for (const [scope, selector, foreground, background, ring] of [
    [navy, 'h2', '255, 255, 255', '19, 17, 87', '99, 210, 250'],
    [light, 'h3', '0, 0, 0', '244, 244, 245', '0, 98, 155'],
    [innerNavy, 'h3', '255, 255, 255', '19, 17, 87', '99, 210, 250'],
  ]) {
    const heading = getComputedStyle(find(`${scope} ${selector}`))
    const surface = getComputedStyle(find(scope === navy ? `${scope} > .ds-section__bg` : scope))
    expect(heading.color === `rgb(${foreground})`, `${scope}: heading foreground`)
    expect(surface.backgroundColor === `rgb(${background})`, `${scope}: surface background`)
    const control = find(`${scope} ${scope === navy ? 'a' : 'button'}`)
    control.focus({ preventScroll: true })
    expect(document.activeElement === control, `${scope}: focus target`)
    expect(getComputedStyle(control).outlineColor === `rgb(${ring})`, `${scope}: focus ring`)
  }
  const narrow = matchMedia('(max-width: 768px)').matches
  for (const [scope, top, bottom] of [
    [navy, narrow ? 40 : 56, narrow ? 56 : 80],
    ['#compact-regression', 32, 40],
    ['#none-regression', 0, 0],
  ] as const) {
    const style = getComputedStyle(find(`${scope} > .ds-section__content`))
    expect(style.paddingTop === `${top}px` && style.paddingBottom === `${bottom}px`, `${scope}: section padding`)
  }
  const section = find(navy)
  const line = find(`${navy} .ds-divider-vertical__line`).getBoundingClientRect()
  expect(getComputedStyle(section).clipPath === 'none', 'section is not clipped')
  expect(getComputedStyle(find(`${navy} > .ds-section__bg`)).clipPath.startsWith('polygon'), 'only background is clipped')
  expect(Math.abs(line.top - section.getBoundingClientRect().top + 36) < 1 && line.height === 72, 'divider straddles boundary')
  expect(document.documentElement.scrollWidth <= window.innerWidth, 'page reflows without horizontal scrolling')

  const first = find('[role="tab"]')
  first.focus({ preventScroll: true })
  first.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
  const last = [...document.querySelectorAll('[role="tab"]')].at(-1)
  expect(document.activeElement === last, 'End transfers tab focus')
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  expect(last?.getAttribute('aria-selected') === 'true', 'End selects the focused tab')
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const skeleton = getComputedStyle(find('.ds-loading-block'))
    expect(skeleton.animationIterationCount === '1' && parseFloat(skeleton.animationDuration) < 0.01, 'reduced motion suppresses skeleton pulse')
  }
  console.table(checks)
  return checks
}
