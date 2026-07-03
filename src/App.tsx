import { useGameState } from './states'
import type { GameType } from './states/types'
import BlackjackScreen from './games/blackjack/BlackjackScreen'

const GAME_LIST: { type: GameType; label: string; desc: string }[] = [
  { type: 'blackjack', label: '♠ Blackjack', desc: 'Beat the dealer. Get as close to 21 as possible without going over.' },
  { type: 'poker', label: '♣ Texas Hold\'em', desc: 'Go head-to-head against the house in Texas Hold\'em Poker.' },
]

function TitleScreen({ onSelectGame }: { onSelectGame: (game: GameType) => void }) {
  return (
    <div className="title-screen">
      <h1>Go! Go! Gamba-Chan!</h1>
      <p className="text-sm text-muted">Pick a game to play</p>
      {GAME_LIST.map((game) => (
        <button key={game.type} className="game-card" onClick={() => onSelectGame(game.type)}>
          <div className="game-card-title">{game.label}</div>
          <div className="game-card-desc">{game.desc}</div>
        </button>
      ))}
    </div>
  )
}

function CasinoScreen() {
  const { activeGame } = useGameState()

  return (
    <div className="casino-screen">
      <div className="flex-1" style={{ minHeight: 0 }}>
        {activeGame === 'blackjack' && <BlackjackScreen />}
        {activeGame === 'poker' && (
          <div style={{ padding: '16px', opacity: 0.5 }}>Texas Hold'em — coming soon</div>
        )}
      </div>
    </div>
  )
}

function PlaceholderScreen({ view }: { view: string }) {
  const { setView } = useGameState()
  return (
    <div style={{ padding: '16px' }}>
      <button className="glass-btn-sm" onClick={() => setView('title')}>← Back</button>
      <p className="text-muted text-sm" style={{ marginTop: '12px' }}>{view} — coming soon</p>
    </div>
  )
}

function App() {
  const { activeView, startGame, recordInput } = useGameState()

  const handleSelectGame = (game: GameType) => {
    recordInput()
    startGame(game)
  }

  return (
    <div className="app-shell">
      <div className="flex-1 flex-row justify-center">
        {activeView === 'title' && <TitleScreen onSelectGame={handleSelectGame} />}
        {activeView === 'casino' && <CasinoScreen />}
        {activeView === 'shop' && <PlaceholderScreen view="Shop" />}
        {activeView === 'leaderboard' && <PlaceholderScreen view="Leaderboard" />}
      </div>
    </div>
  )
}

export default App