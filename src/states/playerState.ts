import { create } from 'zustand'
import type { PlayerProfile, GambaChanProfile, PlayStyle, XPSource } from './types'

// ── Default AI Player Profiles ──

const createDefaultAI = (id: string, name: string, playStyle: PlayStyle): PlayerProfile => ({
  id,
  name,
  isHuman: false,
  skill: 30 + Math.random() * 20,
  riskTolerance: 50 + Math.random() * 30 - 15,
  intuition: 20 + Math.random() * 15,
  luck: Math.random() * 5,
  fatigue: 0,
  experience: {},
  playStyle,
  currentChips: 1000,
  totalChips: 1000,
})

export const DEFAULT_AI_ROSTER: Record<string, PlayerProfile> = {
  'ai-1': createDefaultAI('ai-1', 'Rookie Rick', 'tight-passive'),
  'ai-2': createDefaultAI('ai-2', 'Aggro Anna', 'loose-aggressive'),
  'ai-3': createDefaultAI('ai-3', 'Old Man Mike', 'rock'),
  'ai-4': createDefaultAI('ai-4', 'Wild Wendy', 'maniac'),
}

// ── Default Gamba-Chan Profile (Level 1) ──

export const DEFAULT_GAMBA_CHAN: GambaChanProfile = {
  id: 'gamba-chan',
  name: 'Gamba-Chan',
  isHuman: false,
  skill: 30,
  riskTolerance: 50,
  intuition: 20,
  luck: 0,
  fatigue: 0,
  experience: { poker: 0, blackjack: 0, slots: 0, roulette: 0 },
  playStyle: 'tight-passive',
  currentChips: 1000,
  totalChips: 1000,
  level: 1,
  skillPoints: 3,
  unlockedTraits: [],
  friendshipLevel: 0,
}

// ── Per-game statistics tracked for the player ──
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

/** Full player save-data shape (expanded) */
interface PlayerData {
  saveName: string
  playTimeTotal: number
  idleTime: number
  idleMoneyEarned: number
  stats: Record<string, number>
  cosmetics: Cosmetics
  achievements: string[]
  gameStats: GameStats

  // ── Expanded Stats System ──
  playerProfile: PlayerProfile
  aiRoster: Record<string, PlayerProfile>
  gambaChan: GambaChanProfile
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

  // ── New Actions (Stats System) ──
  gainXP: (source: XPSource) => void
  levelUp: () => void
  updatePlayerProfile: (profile: Partial<PlayerProfile>) => void
  updateGambaChan: (updates: Partial<GambaChanProfile>) => void
  addAIOpponent: (profile: PlayerProfile) => void
  updateAIProfile: (id: string, updates: Partial<PlayerProfile>) => void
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

  // ── Expanded Stats System (defaults) ──
  playerProfile: {
    id: 'player',
    name: name ?? 'Player',
    isHuman: true,
    skill: 50,
    riskTolerance: 50,
    intuition: 50,
    luck: 0,
    fatigue: 0,
    experience: {},
    playStyle: 'tight-passive',
    currentChips: 1000,
    totalChips: 1000,
  },
  aiRoster: { ...DEFAULT_AI_ROSTER },
  gambaChan: { ...DEFAULT_GAMBA_CHAN },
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

  // ── New Actions (Stats System) ──

  gainXP: (source) =>
    set((state) => {
      const gamba = state.data.gambaChan
      let xpGain = source.amount

      // Apply luck stat as XP boost
      xpGain = Math.floor(xpGain * (1 + gamba.luck / 100))

      const currentXP = gamba.experience.poker ?? 0
      const newXP = currentXP + xpGain
      const newLevel = Math.floor(newXP / 1000)

      if (newLevel > gamba.level) {
        // Level up!
        return {
          data: {
            ...state.data,
            gambaChan: {
              ...gamba,
              level: newLevel,
              experience: { ...gamba.experience, poker: newXP },
              skillPoints: gamba.skillPoints + 3,
            },
          },
        }
      }

      return {
        data: {
          ...state.data,
          gambaChan: {
            ...gamba,
            experience: { ...gamba.experience, poker: newXP },
          },
        },
      }
    }),

  levelUp: () =>
    set((state) => {
      const gamba = state.data.gambaChan
      const newLevel = gamba.level + 1
      return {
        data: {
          ...state.data,
          gambaChan: {
            ...gamba,
            level: newLevel,
            skillPoints: gamba.skillPoints + 3,
          },
        },
      }
    }),

  updatePlayerProfile: (updates) =>
    set((state) => ({
      data: {
        ...state.data,
        playerProfile: { ...state.data.playerProfile, ...updates },
      },
    })),

  updateGambaChan: (updates) =>
    set((state) => ({
      data: {
        ...state.data,
        gambaChan: { ...state.data.gambaChan, ...updates },
      },
    })),

  addAIOpponent: (profile) =>
    set((state) => ({
      data: {
        ...state.data,
        aiRoster: { ...state.data.aiRoster, [profile.id]: profile },
      },
    })),

  updateAIProfile: (id, updates) =>
    set((state) => {
      const ai = state.data.aiRoster[id]
      if (!ai) return state
      return {
        data: {
          ...state.data,
          aiRoster: {
            ...state.data.aiRoster,
            [id]: { ...ai, ...updates },
          },
        },
      }
    }),
}))