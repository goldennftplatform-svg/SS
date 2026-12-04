const layouts = [
  ['..#...', '......', '......', '...#..', '#....#', '#.##.#'],
  ['..#...', '..#...', '......', '...#..', '#....#', '..##.#'],
  ['..#...', '......', '...#..', '...#..', '#....#', '#.#..#'],
]

export function campaignLawn(city) {
  const rows = layouts[city % layouts.length]
  return city % 2
    ? { rows: rows.map(row => [...row].reverse().join('')), initial: 5 }
    : { rows, initial: 0 }
}
