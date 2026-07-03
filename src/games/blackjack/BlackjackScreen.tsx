import { useEffect, useRef, useState, useCallback } from 'react'
import { Application } from 'pixi.js'
import { useGameState, usePlayerState } from '../../states'
import { createShoe, handValue, isBlackjack, isBust, canDouble, dealerPlay, determineWinner, payout } from '../../rules/blackjack'
import type { Card, Deck } from '../../rules/types'
import { BlackjackTable } from './BlackjackTable'
import { loadCardAssets } from './CardSprite'

type GamePhase = 'idle' | 'playerTurn' | 'dealerTurn' | 'result'

const BET_STEP = 10
const MIN_BET = 10
const QUICK_BETS = [10, 25, 50, 100]

const btn: React.CSSProperties = {
  padding: '8px 18px',
  border: '1px solid rgba(255,255,255,0.25)',
  borderRadius: '8px',
  background: 'rgba(255,255,255,0.08)',
  color: '#fff',
  fontSize: '0.85rem',
  fontWeight: 600,
  cursor: 'pointer',
}

export default function BlackjackScreen() {
  const canvasRef = useRef<HTMLDivElement>(null)
  const tableRef = useRef<BlackjackTable | null>(null)
  const deckRef = useRef<Deck>([])
  const playerHandRef = useRef<Card[]>([])
  const dealerHandRef = useRef<Card[]>([])

  const [phase, setPhase] = useState<GamePhase>('idle')
  const [loading, setLoading] = useState(true)
  const [currentBet, setCurrentBet] = useState(MIN_BET)

  const coins = useGameStore(s => s.coins)
  const spendCoins = useGameStore(s => s.spendCoins)
  const addCoins = useGameStore(s => s.addCoins)
  const recordInput = useGameStore(s => s.recordInput)
  const recordGame = usePlayerStore(s => s.recordGame)
  const setAutoPlaying = useGameStore(s => s.setAutoPlaying)
  // unused but kept for future nav

  // ── Init PixiJS ──
  useEffect(() => {
    let alive = true
    let app: Application | null = null
    let table: BlackjackTable | null = null
    let resizeFn: (() => void) | null = null

    ;(async () => {
      try {
        await loadCardAssets()
        if (!alive) return

        const container = canvasRef.current
        if (!container) { console.warn('canvas ref missing'); setLoading(false); return }

        app = new Application()
        await app.init({
          resizeTo: container,
          background: 0x0d1b0e,
          antialias: true,
          autoDensity: true,
        })
        if (!alive) { app.destroy({ removeView: true }); return }

        container.appendChild(app.canvas)

        table = new BlackjackTable(app.stage)
        tableRef.current = table
        table.setTableSize(app.screen.width, app.screen.height)

        resizeFn = () => {
          if (app && table) table.setTableSize(app.screen.width, app.screen.height)
        }
        window.addEventListener('resize', resizeFn)

        if (alive) setLoading(false)
      } catch (err) {
        console.error('[Blackjack] init error:', err)
        if (alive) setLoading(false)
      }
    })()

    return () => {
      alive = false
      if (resizeFn) window.removeEventListener('resize', resizeFn)
      table?.destroy()
      app?.destroy({ removeView: true })
    }
  }, [])

  // ── Bet controls ──
  const adjustBet = useCallback((delta: number) => {
    setCurrentBet(b => Math.max(MIN_BET, Math.min(b + delta, coins)))
  }, [coins])

  const setBet = useCallback((amount: number) => {
    setCurrentBet(Math.min(amount, coins))
  }, [coins])

  // ── Deal ──
  const deal = useCallback(() => {
    if (coins < currentBet || phase !== 'idle') return
    recordInput()
    setAutoPlaying(false)

    const table = tableRef.current
    if (!table) return

    spendCoins(currentBet)

    const shoe = createShoe(1)
    deckRef.current = shoe

    const pCards = [shoe.pop()!, shoe.pop()!]
    const dCards = [shoe.pop()!, shoe.pop()!]
    playerHandRef.current = pCards
    dealerHandRef.current = dCards

    table.clear()
    table.renderPlayerCards(pCards)
    table.renderDealerCards(dCards, false)
    table.updateBet(currentBet)

    const pv = handValue(pCards)
    table.updateScore(`${pv.best}`)

    // Check naturals
    const pBJ = isBlackjack(pCards)
    const dBJ = isBlackjack(dCards)

    if (pBJ && dBJ) {
      const w = payout('push', currentBet, true)
      addCoins(w)
      table.showResult('Push — both Blackjack!')
      recordGame({ win: false, tie: true, bet: currentBet, payout: w })
      setPhase('result')
    } else if (pBJ) {
      const w = payout('player', currentBet, true)
      addCoins(w)
      table.showResult('Blackjack!')
      recordGame({ win: true, tie: false, bet: currentBet, payout: w })
      setPhase('result')
    } else {
      setPhase('playerTurn')
    }
  }, [coins, currentBet, phase, spendCoins, addCoins, recordInput, setAutoPlaying, recordGame])

  // ── Hit ──
  const hit = useCallback(() => {
    if (phase !== 'playerTurn') return
    recordInput()

    const table = tableRef.current
    const shoe = deckRef.current
    if (!table) return

    const card = shoe.pop()
    if (!card) return
    playerHandRef.current.push(card)

    table.renderPlayerCards(playerHandRef.current)
    const pv = handValue(playerHandRef.current)
    table.updateScore(`${pv.best}`)

    if (isBust(playerHandRef.current)) {
      table.showResult('Bust!')
      recordGame({ win: false, tie: false, bet: currentBet, payout: 0 })
      setPhase('result')
    }
  }, [phase, currentBet, recordInput, recordGame])

  // ── Stand ──
  const stand = useCallback(() => {
    if (phase !== 'playerTurn') return
    recordInput()

    const table = tableRef.current
    const shoe = deckRef.current
    if (!table) return

    setPhase('dealerTurn')

    // Flip hole card & dealer play
    table.renderDealerCards(dealerHandRef.current, true)
    const dHand = dealerPlay(dealerHandRef.current, shoe)
    dealerHandRef.current = dHand
    table.renderDealerCards(dHand, true)

    const result = determineWinner(playerHandRef.current, dHand)
    const w = payout(result, currentBet, false)
    addCoins(w)

    const pv = handValue(playerHandRef.current)
    const dv = handValue(dHand)
    table.updateScore(`${pv.best} vs ${dv.best}`)

    const msg = result === 'player' ? 'You Win!' : result === 'dealer' ? 'Dealer Wins' : 'Push!'
    table.showResult(msg)
    recordGame({ win: result === 'player', tie: result === 'push', bet: currentBet, payout: w })
    setPhase('result')
  }, [phase, currentBet, addCoins, recordInput, recordGame])

  // ── Double ──
  const double = useCallback(() => {
    if (phase !== 'playerTurn' || !canDouble(playerHandRef.current) || coins < currentBet) return
    recordInput()

    const table = tableRef.current
    const shoe = deckRef.current
    if (!table) return

    const doubledBet = currentBet * 2

    // Deduct the additional bet amount
    spendCoins(currentBet)
    setCurrentBet(doubledBet)
    table.updateBet(doubledBet)

    // One card
    const card = shoe.pop()
    if (!card) return
    playerHandRef.current.push(card)
    table.renderPlayerCards(playerHandRef.current)

    const pv = handValue(playerHandRef.current)
    table.updateScore(`${pv.best}`)

    // Dealer turn
    setPhase('dealerTurn')
    table.renderDealerCards(dealerHandRef.current, true)
    const dHand = dealerPlay(dealerHandRef.current, shoe)
    dealerHandRef.current = dHand
    table.renderDealerCards(dHand, true)

    const result = determineWinner(playerHandRef.current, dHand)
    const w = payout(result, doubledBet, false)
    addCoins(w)

    const dv = handValue(dHand)
    table.updateScore(`${pv.best} vs ${dv.best}`)
    const msg = result === 'player' ? 'You Win!' : result === 'dealer' ? 'Dealer Wins' : 'Push!'
    table.showResult(msg)
    recordGame({ win: result === 'player', tie: result === 'push', bet: doubledBet, payout: w })
    setPhase('result')
  }, [phase, currentBet, coins, spendCoins, addCoins, recordInput, recordGame])

  // ── New hand ──
  const newGame = useCallback(() => {
    recordInput()
    setCurrentBet(MIN_BET)
    setPhase('idle')
    tableRef.current?.clear()
    tableRef.current?.updateBet(0)
  }, [recordInput])

  const canDeal = phase === 'idle' && coins >= currentBet
  const canDoubleNow = phase === 'playerTurn' && canDouble(playerHandRef.current) && coins >= currentBet

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* PixiJS canvas — always rendered so the ref is available when useEffect runs */}
      <div ref={canvasRef} style={{ flex: 1, minHeight: 0, position: 'relative' }}>
        {loading && (
          <div style={{
            position: 'absolute', inset: 0, display: 'flex', alignItems: 'center',
            justifyContent: 'center', opacity: 0.5, fontSize: '0.85rem',
          }}>
            Loading...
          </div>
        )}
      </div>

      {/* Control bar */}
      <div style={{
        display: 'flex', gap: '10px', justifyContent: 'center', alignItems: 'center',
        padding: '10px 16px', borderTop: '1px solid rgba(255,255,255,0.1)',
        flexWrap: 'wrap',
      }}>
        {phase === 'idle' && (
          <>
            {/* Bet controls */}
            <div style={{ display: 'flex', gap: '4px', alignItems: 'center', marginRight: '8px' }}>
              <button style={{ ...btn, padding: '4px 10px', fontSize: '1rem' }} onClick={() => adjustBet(-BET_STEP)} disabled={currentBet <= MIN_BET}>−</button>
              <span style={{ fontSize: '0.85rem', fontWeight: 600, minWidth: '50px', textAlign: 'center' }}>${currentBet}</span>
              <button style={{ ...btn, padding: '4px 10px', fontSize: '1rem' }} onClick={() => adjustBet(BET_STEP)} disabled={currentBet >= coins}>+</button>
            </div>
            {/* Quick bets */}
            <div style={{ display: 'flex', gap: '4px' }}>
              {QUICK_BETS.map(a => (
                <button key={a} style={{ ...btn, padding: '4px 10px', fontSize: '0.75rem', opacity: a <= coins ? 1 : 0.3 }}
                        disabled={a > coins} onClick={() => setBet(a)}>${a}</button>
              ))}
            </div>
            {/* Deal */}
            <button style={{ ...btn, opacity: canDeal ? 1 : 0.4, background: 'rgba(255,255,255,0.15)' }}
                    disabled={!canDeal} onClick={deal}>Deal</button>
          </>
        )}

        {phase === 'playerTurn' && (
          <>
            <button style={btn} onClick={hit}>Hit</button>
            <button style={btn} onClick={stand}>Stand</button>
            <button style={{ ...btn, opacity: canDoubleNow ? 1 : 0.4 }}
                    disabled={!canDoubleNow} onClick={double}>Double (${currentBet * 2})</button>
          </>
        )}

        {phase === 'dealerTurn' && (
          <span style={{ opacity: 0.5, fontSize: '0.85rem' }}>Dealer playing...</span>
        )}

        {phase === 'result' && (
          <button style={btn} onClick={newGame}>New Hand</button>
        )}
      </div>
    </div>
  )
}

const useGameStore = useGameState
const usePlayerStore = usePlayerState