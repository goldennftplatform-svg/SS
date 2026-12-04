import { businessTotals } from './business.js'
import { cities, count, owned } from './region.js'

export const headquartersTitles = ['Bedroom workshop','Neighborhood depot','Regional headquarters','Olympus headquarters']

export function headquartersProgress(save) {
  const regulars = cities.reduce((sum, town) => sum + count(save, town.id), 0)
  const branches = cities.filter(town => owned(save, town.id)).length
  const customers = Object.values(save.recurringCustomers).filter(entry => entry?.active).length
  const { profit } = businessTotals(save.business)
  const stage = branches >= 3 && customers >= 2 && profit >= 1000 ? 3
    : branches >= 1 && regulars >= 10 && profit >= 350 ? 2
    : regulars >= 3 || profit >= 100 ? 1 : 0
  return { regulars, branches, customers, profit, stage }
}
