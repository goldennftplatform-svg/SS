export const SHORTCUT_SAVINGS = 4
export const SHORTCUT_REPAIR = 3
export const MOWER_PAR = 16
export const MOWER_EXTRA_FUEL = 3
export const WALK_SLOW_LABOR = 9
export const WALK_PACK_PREMIUM = 12

export function dispatchAdjustments(mode, result, ride) {
  if (mode === 'route' && ride?.shortcut) {
    const adjustments = [{ label: 'Shortcut travel savings', amount: -SHORTCUT_SAVINGS, kind: 'cost' }]
    if (ride.mistakes) adjustments.push({
      label: 'Shortcut repairs', amount: ride.mistakes * SHORTCUT_REPAIR, kind: 'cost',
    })
    return adjustments
  }
  if (mode === 'mower' && result.stripes > MOWER_PAR) return [{
    label: 'Fuel over budget', amount: (result.stripes - MOWER_PAR) * MOWER_EXTRA_FUEL, kind: 'cost',
  }]
  if (mode === 'walk' && result.packPlan) {
    const adjustments = []
    if (result.packPlan === 'steady') adjustments.push({ label: 'Steady-pace labor', amount: WALK_SLOW_LABOR, kind: 'cost' })
    if (!result.late && result.cleanPasses >= 8 && result.bridgesClear === 3) {
      adjustments.push({ label: 'Pack cohesion premium', amount: WALK_PACK_PREMIUM, kind: 'revenue' })
    }
    return adjustments
  }
  return []
}
