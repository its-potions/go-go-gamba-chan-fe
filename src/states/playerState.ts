import { create } from 'zustand'

/** Per-game statistics tracked for the player */
interface GameStats {
  wins: number
  losses: number
  ties: number
  timePlaying: number // seconds
  biggestBet: number
  biggestWin: number
  biggestLoss: number
}

/** Cosmetic loadout */
interface Cosmetics {
  equipped: string[]
  unlocked: string[]
}

/** Full player save-data shape */
interface PlayerData {
  saveName: string
  playTimeTotal: number
  idleTime: number
  idleMoneyEarned: number
  stats: Record<string, number>
  cosmetics: Cosmetics
  achievements: string[]
  gameStats: GameStats
}

interface PlayerState {
  /** Whether a save is currently loaded (nullable wrapper) */
  isLoaded: boolean
  data: PlayerData

  // Actions
  loadSave: (data: PlayerData) => void
  newSave: (name: string) => void
  clearSave: () => void
  recordGame: (result: { win: boolean; tie: boolean; bet: number; payout: number }) => void
  tickIdle: (seconds: number) => void
  earnIdleMoney: (amount: number) => void
  unlockCosmetic: (id: string) => void
  equipCosmetic: (id: string) => void
  awardAchievement: (id: string) => void
}

const emptyData = (name?: string): PlayerData => ({
  saveName: name ?? '',
  playTimeTotal: 0,
  idleTime: 0,
  idleMoneyEarned: 0,
  stats: {},
  cosmetics: { equipped: [], unlocked: [] },
  achievements: [],
  gameStats: {
    wins: 0,
    losses: 0,
    ties: 0,
    timePlaying: 0,
    biggestBet: 0,
    biggestWin: 0,
    biggestLoss: 0,
  },
})

export const usePlayerState = create<PlayerState>((set) => ({
  isLoaded: false,
  data: emptyData(),

  loadSave: (data) => set({ isLoaded: true, data }),

  newSave: (name) => set({ isLoaded: true, data: emptyData(name) }),

  clearSave: () => set({ isLoaded: false, data: emptyData() }),

  recordGame: ({ win, tie, bet, payout }) =>
    set((state) => {
      const gs = { ...state.data.gameStats }
      if (tie) gs.ties++
      else if (win) gs.wins++
      else gs.losses++

      if (bet > gs.biggestBet) gs.biggestBet = bet
      if (payout > gs.biggestWin) gs.biggestWin = payout
      if (!win && !tie && bet > gs.biggestLoss) gs.biggestLoss = bet

      return { data: { ...state.data, gameStats: gs } }
    }),

  tickIdle: (seconds) =>
    set((state) => ({
      data: {
        ...state.data,
        idleTime: state.data.idleTime + seconds,
      },
    })),

  earnIdleMoney: (amount) =>
    set((state) => ({
      data: {
        ...state.data,
        idleMoneyEarned: state.data.idleMoneyEarned + amount,
      },
    })),

  unlockCosmetic: (id) =>
    set((state) => {
      if (state.data.cosmetics.unlocked.includes(id)) return state
      return {
        data: {
          ...state.data,
          cosmetics: {
            ...state.data.cosmetics,
            unlocked: [...state.data.cosmetics.unlocked, id],
          },
        },
      }
    }),

  equipCosmetic: (id) =>
    set((state) => ({
      data: {
        ...state.data,
        cosmetics: {
          ...state.data.cosmetics,
          equipped: [id], // single-slot equip for now
        },
      },
    })),

  awardAchievement: (id) =>
    set((state) => {
      if (state.data.achievements.includes(id)) return state
      return {
        data: {
          ...state.data,
          achievements: [...state.data.achievements, id],
        },
      }
    }),
}))