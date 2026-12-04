import { ledgerTotals, purchaseCost, type Ledger } from './ledger'

export const milestones = [
  {
    id: 'first',
    name: 'First Blood',
    rule: 'Complete one profitable flip.',
    target: 1,
  },
  {
    id: 'count',
    name: 'Marketplace Menace',
    rule: 'Complete 10 flips, including losses.',
    target: 10,
  },
  {
    id: 'profit',
    name: 'The Money Printer',
    rule: 'Reach $NZ500 cumulative realised profit, net of losses.',
    target: 50000,
  },
  {
    id: 'camera',
    name: 'Camera Roll',
    rule: 'Complete 3 profitable flips explicitly categorised Camera.',
    target: 3,
  },
  {
    id: 'bicycle',
    name: 'Wheel Deal',
    rule: 'Complete 3 profitable flips explicitly categorised Bicycle.',
    target: 3,
  },
  {
    id: 'speed',
    name: 'Speed Demon',
    rule: 'Complete 3 profitable flips held for 3 calendar days or less.',
    target: 3,
  },
  {
    id: 'cleaning',
    name: 'Dumpster Diver',
    rule: 'Complete 3 profitable simple-cleaning flips with 1–10 recorded minutes each.',
    target: 3,
  },
  {
    id: 'bargain',
    name: 'The Lowball Legend',
    rule: 'Complete one flip costing at most $NZ20 all-in, earning at least $NZ50 and 100% net return.',
    target: 1,
  },
  {
    id: 'bankroll',
    name: 'Financial Menace',
    rule: 'Reach $NZ1,500 bankroll and $NZ1,000 cumulative realised profit together. Deposits alone cannot qualify.',
    target: 100,
  },
  {
    id: 'breadth',
    name: 'Jack of All Trades',
    rule: 'Complete profitable flips in 5 distinct explicitly recorded functional practical-goods categories. Other/unknown categories do not count.',
    target: 5,
  },
  {
    id: 'gaming',
    name: 'Console Yourself',
    rule: 'Complete 3 profitable flips explicitly categorised Gaming equipment.',
    target: 3,
  },
  {
    id: 'tools',
    name: 'Power Trip',
    rule: 'Complete 3 profitable flips explicitly categorised Tools / power tools.',
    target: 3,
  },
  {
    id: 'recycling',
    name: 'Back in the Bank',
    rule: 'Complete 5 profitable flips held for 7 calendar days or less, each costing at most $NZ100 all-in.',
    target: 5,
  },
  {
    id: 'streak',
    name: 'Five for Five',
    rule: 'Complete 5 consecutive profitable flips in sale-date order. Break-even or loss resets the streak; same-day sales use recorded order.',
    target: 5,
  },
] as const

export function achievements(ledger: Ledger) {
  const totals = ledgerTotals(ledger)
  const completed = new Map(
    totals.completed.map((item) => [item.sale.id, item]),
  )
  const values = {
    first: 0,
    count: 0,
    profit: 0,
    camera: 0,
    bicycle: 0,
    speed: 0,
    cleaning: 0,
    bargain: 0,
    bankroll: 0,
    breadth: 0,
    gaming: 0,
    tools: 0,
    recycling: 0,
    streak: 0,
  }
  const categories = new Set<string>()
  const result = milestones.map((milestone) => ({
    ...milestone,
    progress: 0,
    unlockedOn: null as string | null,
  }))
  totals.transactions.forEach((entry, index) => {
    const item = completed.get(entry.id)
    if (item) {
      values.count++
      values.streak = item.profit > 0 ? values.streak + 1 : 0
      if (item.profit > 0) {
        values.first++
        if (item.purchase.category === 'camera') values.camera++
        if (item.purchase.category === 'bicycle') values.bicycle++
        if (item.purchase.category === 'gaming') values.gaming++
        if (item.purchase.category === 'tools') values.tools++
        if (
          item.purchase.functional === true &&
          item.purchase.category &&
          item.purchase.category !== 'other'
        ) {
          categories.add(item.purchase.category)
          values.breadth = categories.size
        }
        if (item.days <= 3) values.speed++
        if (
          item.purchase.preparation === 'cleaning' &&
          item.purchase.workMinutes !== undefined &&
          item.purchase.workMinutes >= 1 &&
          item.purchase.workMinutes <= 10
        )
          values.cleaning++
        const cost = purchaseCost(item.purchase)
        if (item.days <= 7 && cost <= 10000) values.recycling++
        if (cost <= 2000 && item.profit >= 5000 && item.profit >= cost)
          values.bargain++
      }
    }
    const point = totals.timeline[index]
    values.profit = point.realisedProfit
    values.bankroll = Math.floor(
      Math.min(point.bankroll / 150000, point.realisedProfit / 100000) * 100,
    )
    for (const milestone of result) {
      milestone.progress = Math.max(
        milestone.progress,
        Math.min(milestone.target, values[milestone.id]),
      )
      if (!milestone.unlockedOn && values[milestone.id] >= milestone.target)
        milestone.unlockedOn = entry.date
    }
  })
  return result
}
