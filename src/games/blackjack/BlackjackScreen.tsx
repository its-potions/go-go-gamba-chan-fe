import { useEffect, useRef, useState, useCallback } from 'react'
import { Application } from 'pixi.js'
import { useGameState, usePlayerState } from '../../states'
import { createShoe, handValue, isBlackjack, isBust, canDouble, dealerPlay, determineWinner, payout } from '../../rules/blackjack'
import type { Card, Deck } from '../../rules/types'
import { BlackjackTable } from './BlackjackTable'
import { loadCardAssets } from './CardSprite'

type GamePhase = 'idle' | 'dealing' | 'playerTurn' | 'dealerTurn' | 'result'

const BET_AMOUNT = 10

const btnStyle: React.CSSProperties = {
  padding: '8px 18px',
  border: '1px solid rgba(255,255,255,0.25)',
  borderRadius: '8px',
  background: 'rgba(255,255,255,0.08)',
  color: '#fff',
  fontSize: '0.85rem',
  fontWeight: 600,
  cursor: 'pointer',
  transition: 'background 0.15s',
}

export default function BlackjackScreen() {
  const canvasRef = useRef<HTMLDivElement>(null)
  const appRef = useRef<Application | null>(null)
  const tableRef = useRef<BlackjackTable | null>(null)
  const deckRef = useRef<Deck>([])
  const playerHandRef = useRef<Card[]>([])
  const dealerHandRef = useRef<Card[]>([])

  const [phase, setPhase] = useState<GamePhase>('idle')
  const [loading, setLoading] = useState(true)
  const [currentBet, setCurrentBet] = useState(BET_AMOUNT)

  const coins = useGameStore(s => s.coins)
  const spendCoins = useGameStore(s => s.spendCoins)
  const addCoins = useGameStore(s => s.addCoins)
  const recordInput = useGameStore(s => s.recordInput)
  const recordGame = usePlayerStore(s => s.recordGame)
  const setAutoPlaying = useGameStore(s => s.setAutoPlaying)

  // ── Init PixiJS ──
  useEffect(() => {
    let app: Application | null = null
    let table: BlackjackTable | null = null

    ;(async () => {
      await loadCardAssets()

      app = new Application()
      await app.init({
        resizeTo: canvasRef.current!,
        background: 0x0d1b0e,
        antialias: true,
        autoDensity: true,
      })

      canvasRef.current!.appendChild(app.canvas)
      appRef.current = app

      table = new BlackjackTable(app.stage)
      tableRef.current = table
      table.setTableSize(app.screen.width, app.screen.height)

      // Resize handler
      const resize = () => {
        if (app && table) {
          table.setTableSize(app.screen.width, app.screen.height)
        }
      }
      window.addEventListener('resize', resize)

      setLoading(false)

      return () => {
        window.removeEventListener('resize', resize)
        table?.destroy()
        app?.destroy({ removeView: true })
      }
    })()

    return () => {
      app?.destroy({ removeView: true })
    }
  }, [])

  // ── Game Actions ──
  const deal = useCallback(() => {
    if (coins < currentBet) return
    recordInput()
    setAutoPlaying(false)

    const table = tableRef.current
    if (!table) return

    // Deduct bet
    spendCoins(currentBet)

    // Create shoe
    const shoe = createShoe(1)
    deckRef.current = shoe

    // Deal
    const pCards: Card[] = [shoe.pop()!, shoe.pop()!]
    const dCards: Card[] = [shoe.pop()!, shoe.pop()!]
    playerHandRef.current = pCards
    dealerHandRef.current = dCards

    // Render
    table.clear()
    table.renderPlayerCards(pCards)
    table.renderDealerCards(dCards, false)
    table.updateBet(currentBet)

    const pv = handValue(pCards)
    table.updateScore(`Value: ${pv.best}`)

    // Check for natural blackjack
    if (isBlackjack(pCards)) {
      // Dealer blackjack check
      if (isBlackjack(dCards)) {
        // Push
        const result = determineWinner(pCards, dCards)
        const bet = currentBet
        const winnings = payout(result, bet, true)
        addCoins(winnings)
        table.showResult('Push! Both have Blackjack')
        recordGame({ win: false, tie: true, bet, payout: winnings })
        setPhase('result')
      } else {
        // Player blackjack (3:2 payout)
        const bet = currentBet
        const winnings = payout('player', bet, true)
        addCoins(winnings)
        table.showResult('Blackjack!')
        recordGame({ win: true, tie: false, bet, payout: winnings })
        setPhase('result')
      }
    } else {
      setPhase('playerTurn')
    }
  }, [coins, currentBet, spendCoins, addCoins, recordInput, setAutoPlaying, recordGame])

  const hit = useCallback(() => {
    recordInput()
    const table = tableRef.current
    const shoe = deckRef.current
    if (!table || phase !== 'playerTurn') return

    const card = shoe.pop()
    if (!card) return
    playerHandRef.current.push(card)
    table.renderPlayerCards(playerHandRef.current)

    const pv = handValue(playerHandRef.current)
    table.updateScore(`Value: ${pv.best}`)

    if (isBust(playerHandRef.current)) {
      table.showResult('Bust!')
      recordGame({ win: false, tie: false, bet: currentBet, payout: 0 })
      setPhase('result')
    }
  }, [phase, currentBet, recordInput, recordGame])

  const stand = useCallback(() => {
    recordInput()
    const table = tableRef.current
    const shoe = deckRef.current
    if (!table || phase !== 'playerTurn') return

    setPhase('dealerTurn')

    // Flip dealer's hole card
    table.renderDealerCards(dealerHandRef.current, true)

    // Dealer plays
    const dHand = dealerPlay(dealerHandRef.current, shoe)
    dealerHandRef.current = dHand
    table.renderDealerCards(dHand, true)

    // Determine winner
    const result = determineWinner(playerHandRef.current, dHand)
    const bet = currentBet
    const winnings = payout(result, bet, false)
    addCoins(winnings)

    // Show result
    const pv = handValue(playerHandRef.current)
    const dv = handValue(dHand)
    table.updateScore(`You: ${pv.best}  |  Dealer: ${dv.best}`)

    const msg = result === 'player' ? 'You Win!' : result === 'dealer' ? 'Dealer Wins' : 'Push!'
    table.showResult(msg)
    recordGame({ win: result === 'player', tie: result === 'push', bet, payout: winnings })
    setPhase('result')
  }, [phase, currentBet, addCoins, recordInput, recordGame])

  const double = useCallback(() => {
    recordInput()
    const table = tableRef.current
    const shoe = deckRef.current
    if (!table || phase !== 'playerTurn' || !canDouble(playerHandRef.current)) return

    // Double the bet
    const doubledBet = currentBet * 2
    if (coins < currentBet) return // can't afford double
    spendCoins(currentBet) // second deduction (first was in deal)
    setCurrentBet(doubledBet)
    table.updateBet(doubledBet)

    // One card
    const card = shoe.pop()
    if (!card) return
    playerHandRef.current.push(card)
    table.renderPlayerCards(playerHandRef.current)

    const pv = handValue(playerHandRef.current)
    table.updateScore(`Value: ${pv.best}`)

    // Dealer's turn
    setPhase('dealerTurn')
    table.renderDealerCards(dealerHandRef.current, true)
    const dHand = dealerPlay(dealerHandRef.current, shoe)
    dealerHandRef.current = dHand
    table.renderDealerCards(dHand, true)

    // Result
    const result = determineWinner(playerHandRef.current, dHand)
    const winnings = payout(result, doubledBet, false)
    addCoins(winnings)

    const dv = handValue(dHand)
    table.updateScore(`You: ${pv.best}  |  Dealer: ${dv.best}`)
    const msg = result === 'player' ? 'You Win!' : result === 'dealer' ? 'Dealer Wins' : 'Push!'
    table.showResult(msg)
    recordGame({ win: result === 'player', tie: result === 'push', bet: doubledBet, payout: winnings })
    setPhase('result')
  }, [phase, currentBet, coins, spendCoins, addCoins, recordInput, recordGame])

  const newGame = useCallback(() => {
    recordInput()
    setCurrentBet(BET_AMOUNT)
    setPhase('idle')
    tableRef.current?.clear()
    tableRef.current?.updateBet(0)
    tableRef.current?.hideResult()
  }, [recordInput])

  const canDoubleNow = phase === 'playerTurn' && canDouble(playerHandRef.current) && coins >= currentBet

  // Determine if dealing is possible
  const canDeal = phase === 'idle' && coins >= currentBet

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', opacity: 0.5 }}>
        Loading...
      </div>
    )
  }

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* PixiJS canvas */}
      <div ref={canvasRef} style={{ flex: 1, minHeight: 0 }} />

      {/* Control bar */}
      <div style={{
        display: 'flex',
        gap: '10px',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '10px 16px',
        borderTop: '1px solid rgba(255,255,255,0.1)',
      }}>
        {phase === 'idle' && (
          <button
            style={{ ...btnStyle, opacity: canDeal ? 1 : 0.4 }}
            disabled={!canDeal}
            onClick={deal}
          >
            Deal (${currentBet})
          </button>
        )}

        {(phase === 'playerTurn') && (
          <>
            <button style={btnStyle} onClick={hit}>Hit</button>
            <button style={btnStyle} onClick={stand}>Stand</button>
            <button
              style={{ ...btnStyle, opacity: canDoubleNow ? 1 : 0.4 }}
              disabled={!canDoubleNow}
              onClick={double}
            >
              Double
            </button>
          </>
        )}

        {(phase === 'dealerTurn') && (
          <span style={{ opacity: 0.5, fontSize: '0.85rem' }}>Dealer playing...</span>
        )}

        {phase === 'result' && (
          <button style={btnStyle} onClick={newGame}>New Hand</button>
        )}
      </div>
    </div>
  )
}

// Local store access to avoid import noise
const useGameStore = useGameState
const usePlayerStore = usePlayerState