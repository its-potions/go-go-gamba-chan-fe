import { create } from 'zustand'
import type { GameType, ViewType, GameEvent } from './types'

// ── Global Game State ──
// Tracks: which game is active, navigation, idle detection, coins
// Does NOT track game-specific state (that's in each game's state)

interface GameState {
  coins: number
  activeView: ViewType
  activeGame: GameType | null
  isIdle: boolean
  lastActiveTimestamp: number
  currentEvents: GameEvent[]

  // Idle / autoplay tracking
  lastInputTimestamp: number
  idleThreshold: number
  isAutoPlaying: boolean

  // Actions
  setView: (view: ViewType) => void
  startGame: (game: GameType) => void
  stopGame: () => void
  addCoins: (amount: number) => void
  spendCoins: (amount: number) => boolean
  addEvent: (event: GameEvent) => void
  removeEvent: (id: string) => void
  recordInput: () => void
  setIdleThreshold: (ms: number) => void
  setAutoPlaying: (playing: boolean) => void
  getIdleDuration: () => number
  isPastThreshold: () => boolean
}

export const useGameState = create<GameState>((set, get) => ({
  coins: 100,
  activeView: 'title',
  activeGame: null,
  isIdle: false,
  lastActiveTimestamp: Date.now(),
  currentEvents: [],

  lastInputTimestamp: Date.now(),
  idleThreshold: 180_000,
  isAutoPlaying: false,

  setView: (view) => set({ activeView: view }),

  startGame: (game) => set({ activeGame: game, activeView: 'casino' }),

  stopGame: () => set({ activeGame: null, activeView: 'title' }),

  addCoins: (amount) => set((state) => ({ coins: state.coins + amount })),

  spendCoins: (amount) => {
    const { coins } = get()
    if (coins < amount) return false
    set({ coins: coins - amount })
    return true
  },

  addEvent: (event) =>
    set((state) => ({
      currentEvents: [...state.currentEvents.filter((e) => e.id !== event.id), event],
    })),

  removeEvent: (id) =>
    set((state) => ({
      currentEvents: state.currentEvents.filter((e) => e.id !== id),
    })),

  recordInput: () => set({ lastInputTimestamp: Date.now(), isAutoPlaying: false }),

  setIdleThreshold: (ms) => set({ idleThreshold: ms }),

  setAutoPlaying: (playing) => set({ isAutoPlaying: playing }),

  getIdleDuration: () => Date.now() - get().lastInputTimestamp,

  isPastThreshold: () => Date.now() - get().lastInputTimestamp > get().idleThreshold,
}))
