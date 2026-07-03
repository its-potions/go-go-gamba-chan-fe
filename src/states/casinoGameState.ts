import { create } from 'zustand'
import type { GameType, Outcome, BetEntry } from './types'

/** Per-game slots state for the MVP */
interface SlotsState {
  reels: number[][] // symbol indices per reel
  spinning: boolean
}

interface CasinoGameState {
  currentGame: GameType | null
  currentBet: number
  isPlaying: boolean
  lastOutcome: Outcome | null
  betHistory: BetEntry[]
  slots: SlotsState

  // Actions
  placeBet: (amount: number) => void
  resolveBet: (outcome: Outcome, payout: number) => void
  setPlaying: (playing: boolean) => void
  setSlotsState: (state: Partial<SlotsState>) => void
  resetCasino: () => void
}

const MAX_HISTORY = 50
const initialSlots: SlotsState = {
  reels: [[], [], []],
  spinning: false,
}

export const useCasinoGameState = create<CasinoGameState>((set) => ({
  currentGame: null,
  currentBet: 0,
  isPlaying: false,
  lastOutcome: null,
  betHistory: [],
  slots: { ...initialSlots },

  placeBet: (amount) =>
    set({
      currentBet: amount,
      lastOutcome: null,
    }),

  resolveBet: (outcome, payout) =>
    set((state) => {
      const entry: BetEntry = {
        game: state.currentGame ?? 'slots',
        amount: state.currentBet,
        outcome,
        payout,
        timestamp: Date.now(),
      }
      const history = [entry, ...state.betHistory].slice(0, MAX_HISTORY)
      return {
        currentBet: 0,
        isPlaying: false,
        lastOutcome: outcome,
        betHistory: history,
      }
    }),

  setPlaying: (playing) => set({ isPlaying: playing }),

  setSlotsState: (partial) =>
    set((state) => ({
      slots: { ...state.slots, ...partial },
    })),

  resetCasino: () =>
    set({
      currentGame: null,
      currentBet: 0,
      isPlaying: false,
      lastOutcome: null,
      slots: { ...initialSlots },
    }),
}))