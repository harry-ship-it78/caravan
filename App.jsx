import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createShuffledDeck, dealCards, drawOne } from './game/cardUtils.js';
import {
  canPlaceCardOnTarget,
  canPlaceCardOnTargetWithReason,
  computePileView,
  computePlayerTotals,
  isFaceCard,
  isNumericOrAce,
} from './game/rules.js';
import Hand, { OpponentHand } from './components/Hand.jsx';
import { Card, CardDefs } from './components/CardArt.jsx';
import Pile from './components/Pile.jsx';
import Rules from './components/Rules.jsx';
import DebugPanel from './components/DebugPanel.jsx';
import { MobileProvider, useMobile } from './contexts/MobileContext.jsx';

const RANK_NAMES = { A: 'Ace', J: 'Jack', Q: 'Queen', K: 'King' };

const initialGame = () => {
  const deck = createShuffledDeck();
  const [playerHand, deckAfterP] = dealCards(deck, 5);
  const [aiHand, deckAfterAI] = dealCards(deckAfterP, 5);

  return {
    deck: deckAfterAI,
    players: {
      player: { hand: playerHand, piles: [{ cards: [] }, { cards: [] }, { cards: [] }] },
      ai: { hand: aiHand, piles: [{ cards: [] }, { cards: [] }, { cards: [] }] }
    },
    turn: 'player',
    aiEnabled: true,
    gameOver: false,
    winner: null,
    message: null,
    moveCount: 0,
    moveLog: []
  };
};

function GameContent() {
  const [game, setGame] = useState(initialGame);
  const { isMobileMode, toggleMobileMode } = useMobile();

  // Stable ref for effects/timers
  const gameRef = useRef(game);
  useEffect(() => {
    gameRef.current = game;
  }, [game]);

  // AI scheduling guards
  const aiTimerRef = useRef(null);
  const aiMoveTokenRef = useRef(0);

  const resetGame = useCallback(() => {
    if (aiTimerRef.current) {
      clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
    aiMoveTokenRef.current++;
    setGame(initialGame());
  }, []);

  // Scores
  const playerTotals = useMemo(
    () => computePlayerTotals(game.players.player.piles),
    [game.players.player.piles]
  );
  const aiTotals = useMemo(
    () => computePlayerTotals(game.players.ai.piles),
    [game.players.ai.piles]
  );

  // End condition: a player wins as soon as all three of their piles are in [21..26]
  const isInRange = useCallback((t) => t >= 21 && t <= 26, []);
  const playerAllInRange = useMemo(
    () => playerTotals.perPile.every(isInRange),
    [playerTotals.perPile, isInRange]
  );
  const aiAllInRange = useMemo(
    () => aiTotals.perPile.every(isInRange),
    [aiTotals.perPile, isInRange]
  );

  const decideWinnerIfAny = useCallback(() => {
    // If neither player has all three piles in range, no winner yet.
    if (!playerAllInRange && !aiAllInRange) return null;
    if (playerAllInRange && !aiAllInRange) return 'player';
    if (aiAllInRange && !playerAllInRange) return 'ai';
    // Both met the condition at the same time: tiebreak on total sum.
    if (playerTotals.total > aiTotals.total) return 'player';
    if (aiTotals.total > playerTotals.total) return 'ai';
    return 'tie';
  }, [playerAllInRange, aiAllInRange, playerTotals.total, aiTotals.total]);

  // Stop the game immediately when the condition is met by either player.
  useEffect(() => {
    if (game.gameOver) return;
    const w = decideWinnerIfAny();
    if (w) {
      setGame((g) => ({ ...g, gameOver: true, winner: w }));
    }
  }, [decideWinnerIfAny, game.gameOver]);

  // Invalidate pending AI move when toggling AI
  useEffect(() => {
    if (aiTimerRef.current) {
      clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
    aiMoveTokenRef.current++;
  }, [game.aiEnabled]);

  // Core placement with optional target index (chronological visible order)
  const placeCard = useCallback((actorSide, targetSide, cardId, pileIndex, targetVisibleIndex = null) => {
    setGame((g) => {
      if (g.gameOver) return g;

      const actor = g.players[actorSide];
      const target = g.players[targetSide];

      const handIndex = actor.hand.findIndex((c) => c.id === cardId);
      if (handIndex < 0) return g;

      const card = actor.hand[handIndex];
      const targetPile = target.piles[pileIndex];
      const pileCards = targetPile.cards;

      // Validate with reason for better messages
      const validation = canPlaceCardOnTargetWithReason(card, pileCards, actorSide, targetSide);
      if (!validation.ok) {
        return { ...g, message: validation.reason || 'Invalid move.' };
      }

      let newRaw = [...pileCards];

      if (isNumericOrAce(card)) {
        // Numbers/Aces always append: visually become a new layer at the bottom of the spine
        newRaw.push(card);
      } else {
        // Face cards
        if (pileCards.length > 0 && targetVisibleIndex === null) {
          return { ...g, message: 'Choose a specific card to place J/Q/K onto.' };
        }
        if (targetVisibleIndex === null) {
          // Empty pile and face card: Q/J allowed (K requires a numeric target)
          if (card.rank === 'K') {
            return { ...g, message: 'King must be placed on a number or Ace.' };
          }
          newRaw.push(card);
        } else {
          const insertAt = targetVisibleIndex + 1; // right after targeted card in chronological order
          const targetCard = newRaw[targetVisibleIndex];

          if (card.rank === 'K') {
            const valid = targetCard && isNumericOrAce(targetCard) && !targetCard.removed;
            if (!valid) {
              return { ...g, message: 'King must be placed on a number or Ace that is not removed.' };
            }
          }
          newRaw.splice(insertAt, 0, card);

          // Jack ghosts the target (keeps it visible, removed from scoring)
          if (card.rank === 'J') {
            if (targetCard) {
              newRaw[targetVisibleIndex] = { ...targetCard, removed: true };
            }
          }
        }
      }

      // Draw one for the actor
      const [drawn, newDeck] = drawOne(g.deck);
      const newActorHand = [...actor.hand];
      newActorHand.splice(handIndex, 1);
      if (drawn) newActorHand.push(drawn);

      const newPlayers = {
        player: { ...g.players.player },
        ai: { ...g.players.ai }
      };

      newPlayers[actorSide] = { ...newPlayers[actorSide], hand: newActorHand };
      newPlayers[targetSide] = {
        ...newPlayers[targetSide],
        piles: newPlayers[targetSide].piles.map((p, idx) =>
          idx === pileIndex ? { ...p, cards: newRaw } : p
        )
      };

      const nextTurn = actorSide === 'player' ? 'ai' : 'player';

      const moveEntry = {
        actor: actorSide,
        target: targetSide,
        cardRank: card.rank,
        pileIndex,
        targetVisibleIndex,
        aiEnabledAtMove: g.aiEnabled,
        prevTurn: g.turn,
        nextTurn,
        time: Date.now()
      };

      return {
        ...g,
        players: newPlayers,
        deck: newDeck,
        turn: nextTurn,
        moveCount: g.moveCount + 1,
        message: null,
        moveLog: [...g.moveLog, moveEntry]
      };
    });
  }, []);

  // CanDrop helpers
  const canDropOnTargetPileContainer = useCallback(
    (targetSide, pileIndex, payload) => {
      if (!payload || payload.source !== 'hand') return false;
      const actor = payload.owner;
      if (actor !== 'player' && actor !== 'ai') return false;
      if (actor !== game.turn) return false;
      const card = game.players[actor].hand.find((c) => c.id === payload.cardId);
      if (!card) return false;
      if (!isNumericOrAce(card)) return false; // container only accepts numeric/ace
      return canPlaceCardOnTarget(card, game.players[targetSide].piles[pileIndex].cards, actor, targetSide);
    },
    [game.players, game.turn]
  );

  const canDropOnTargetPileCard = useCallback(
    (targetSide, pileIndex, targetVisibleIndex, payload) => {
      if (!payload || payload.source !== 'hand') return false;
      const actor = payload.owner;
      if (actor !== 'player' && actor !== 'ai') return false;
      if (actor !== game.turn) return false;
      const card = game.players[actor].hand.find((c) => c.id === payload.cardId);
      if (!card || !isFaceCard(card)) return false;

      // Base rule
      if (!canPlaceCardOnTarget(card, game.players[targetSide].piles[pileIndex].cards, actor, targetSide)) {
        return false;
      }

      // Additional constraint for King: must target numeric/ace not removed
      if (card.rank === 'K') {
        const pileCards = game.players[targetSide].piles[pileIndex].cards;
        const targetCard = pileCards[targetVisibleIndex];
        const isValidTarget = targetCard && isNumericOrAce(targetCard) && !targetCard.removed;
        if (!isValidTarget) return false;
      }

      return true;
    },
    [game.players, game.turn]
  );

  // Container drops (numeric/ace)
  const onDropToPlayerPileContainer = useCallback(
    (pileIndex, data) => {
      if (game.gameOver) return;
      try {
        const payload = JSON.parse(data);
        if (payload.source !== 'hand') return;
        const actor = payload.owner;
        if (actor !== game.turn) return;
        const card = game.players[actor].hand.find((c) => c.id === payload.cardId);
        if (!card) return;
        if (!isNumericOrAce(card)) {
          setGame((g) => ({ ...g, message: 'Picture cards (J/Q/K) must be dropped onto a specific card.' }));
          return;
        }
        placeCard(actor, 'player', payload.cardId, pileIndex, null);
      } catch { /* ignore */ }
    },
    [game.gameOver, game.turn, game.players, placeCard]
  );

  const onDropToAiPileContainer = useCallback(
    (pileIndex, data) => {
      if (game.gameOver) return;
      try {
        const payload = JSON.parse(data);
        if (payload.source !== 'hand') return;
        const actor = payload.owner;
        if (actor !== game.turn) return;
        const card = game.players[actor].hand.find((c) => c.id === payload.cardId);
        if (!card) return;
        if (!isNumericOrAce(card)) {
          setGame((g) => ({ ...g, message: 'Picture cards (J/Q/K) must be dropped onto a specific card.' }));
          return;
        }
        placeCard(actor, 'ai', payload.cardId, pileIndex, null);
      } catch { /* ignore */ }
    },
    [game.gameOver, game.turn, game.players, placeCard]
  );

  // Targeted (card) drops for face cards
  const onDropToPlayerPileCard = useCallback(
    (pileIndex, targetVisibleIndex, data) => {
      if (game.gameOver) return;
      try {
        const payload = JSON.parse(data);
        if (payload.source !== 'hand') return;
        const actor = payload.owner;
        if (actor !== game.turn) return;
        const card = game.players[actor].hand.find((c) => c.id === payload.cardId);
        if (!card || !isFaceCard(card)) return;
        placeCard(actor, 'player', payload.cardId, pileIndex, targetVisibleIndex);
      } catch { /* ignore */ }
    },
    [game.gameOver, game.turn, game.players, placeCard]
  );

  const onDropToAiPileCard = useCallback(
    (pileIndex, targetVisibleIndex, data) => {
      if (game.gameOver) return;
      try {
        const payload = JSON.parse(data);
        if (payload.source !== 'hand') return;
        const actor = payload.owner;
        if (actor !== game.turn) return;
        const card = game.players[actor].hand.find((c) => c.id === payload.cardId);
        if (!card || !isFaceCard(card)) return;
        placeCard(actor, 'ai', payload.cardId, pileIndex, targetVisibleIndex);
      } catch { /* ignore */ }
    },
    [game.gameOver, game.turn, game.players, placeCard]
  );

  // AI (simple safe auto-play)
  useEffect(() => {
    if (!game.aiEnabled || game.gameOver || game.turn !== 'ai') return;

    if (aiTimerRef.current) {
      clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }

    const localToken = ++aiMoveTokenRef.current;
    const scheduledMoveCount = game.moveCount;
    const thinkMs = 600 + Math.floor(Math.random() * 600);

    aiTimerRef.current = setTimeout(() => {
      aiTimerRef.current = null;

      const g = gameRef.current;
      if (!g || g.gameOver || !g.aiEnabled || g.turn !== 'ai') return;
      if (aiMoveTokenRef.current !== localToken) return;
      if (g.moveCount !== scheduledMoveCount) return;

      const ai = g.players.ai;

      // Face-card target: the latest card, except a King needs a live number/Ace
      // (otherwise placeCard rejects it and the AI never hands the turn back).
      const faceTarget = (card, cards) => {
        if (card.rank !== 'K') return cards.length - 1;
        for (let k = cards.length - 1; k >= 0; k--) {
          if (isNumericOrAce(cards[k]) && !cards[k].removed) return k;
        }
        return -1;
      };

      const moves = [];
      ai.hand.forEach((card) => {
        // Own piles
        for (let i = 0; i < 3; i++) {
          const pile = g.players.ai.piles[i];
          const can = canPlaceCardOnTarget(card, pile.cards, 'ai', 'ai');
          if (can) {
            if (isFaceCard(card) && pile.cards.length > 0) {
              const targetIdx = faceTarget(card, pile.cards);
              if (targetIdx >= 0) moves.push({ actor: 'ai', target: 'ai', cardId: card.id, pileIndex: i, tvi: targetIdx });
            } else if (isNumericOrAce(card)) {
              moves.push({ actor: 'ai', target: 'ai', cardId: card.id, pileIndex: i, tvi: null });
            }
          }
        }
        // Opponent piles (face only)
        for (let i = 0; i < 3; i++) {
          const pile = g.players.player.piles[i];
          const can = canPlaceCardOnTarget(card, pile.cards, 'ai', 'player');
          if (can && isFaceCard(card) && pile.cards.length > 0) {
            const targetIdx = faceTarget(card, pile.cards);
            if (targetIdx >= 0) moves.push({ actor: 'ai', target: 'player', cardId: card.id, pileIndex: i, tvi: targetIdx });
          }
        }
      });

      if (moves.length === 0) {
        setGame((state) => ({ ...state, turn: 'player', message: 'Opponent skipped (no valid moves).' }));
        return;
      }

      const pick = moves[Math.floor(Math.random() * moves.length)];

      const g2 = gameRef.current;
      if (!g2 || g2.gameOver || !g2.aiEnabled || g2.turn !== 'ai') return;
      if (aiMoveTokenRef.current !== localToken) return;
      if (g2.moveCount !== scheduledMoveCount) return;

      placeCard(pick.actor, pick.target, pick.cardId, pick.pileIndex, pick.tvi);
    }, thinkMs);

    return () => {
      if (aiTimerRef.current) {
        clearTimeout(aiTimerRef.current);
        aiTimerRef.current = null;
      }
    };
  }, [game.turn, game.aiEnabled, game.gameOver, game.moveCount, placeCard]);

  // Pile views (layout uses visible chronological order)
  const playerPerPileViews = useMemo(
    () => game.players.player.piles.map((p) => computePileView(p.cards)),
    [game.players.player.piles]
  );

  const aiPerPileViews = useMemo(
    () => game.players.ai.piles.map((p) => computePileView(p.cards)),
    [game.players.ai.piles]
  );

  const winnerBanner = useMemo(() => {
    if (!game.gameOver) return null;
    return game.winner === 'player'
      ? { title: 'You win', line: 'All three of your caravans sold first.' }
      : game.winner === 'ai'
      ? { title: 'Opponent wins', line: 'Their three caravans sold first.' }
      : { title: 'Dead even', line: 'Both sides sold on the same turn with equal totals.' };
  }, [game.gameOver, game.winner]);

  const pilesDroppable =
    !game.gameOver && (game.turn === 'player' || (!game.aiEnabled && game.turn === 'ai'));

  // Live drag state, used only to light up legal targets
  const [dragPayload, setDragPayload] = useState(null);
  const onDragStartCard = useCallback((p) => setDragPayload(p), []);
  const onDragEndCard = useCallback(() => setDragPayload(null), []);
  // Tap-to-play: tapping a hand card selects it (tap again to deselect)
  const onSelectCard = useCallback(
    (p) => setDragPayload((cur) => (cur && cur.cardId === p.cardId ? null : p)),
    []
  );
  useEffect(() => { setDragPayload(null); }, [game.moveCount, game.turn]);

  const [panel, setPanel] = useState(null); // 'rules' | 'debug' | null

  const turnText = game.gameOver
    ? 'Game over'
    : game.turn === 'player'
    ? 'Your move'
    : game.aiEnabled
    ? 'Opponent is thinking…'
    : 'Opponent to move (hot seat)';

  const deckLayers = Math.min(8, Math.ceil(game.deck.length / 6));

  const renderPiles = (side, views) =>
    game.players[side].piles.map((pile, idx) => (
      <Pile
        key={`${side}-pile-${idx}`}
        owner={side}
        pileIndex={idx}
        pile={pile}
        pileView={views[idx]}
        dragPayload={dragPayload}
        onDropContainer={(data) => (side === 'ai' ? onDropToAiPileContainer : onDropToPlayerPileContainer)(idx, data)}
        isDropAllowedContainer={pilesDroppable}
        onCanDropContainer={(payload) => canDropOnTargetPileContainer(side, idx, payload)}
        onDropCard={(tvi, data) => (side === 'ai' ? onDropToAiPileCard : onDropToPlayerPileCard)(idx, tvi, data)}
        isDropAllowedCard={pilesDroppable}
        onCanDropCard={(tvi, payload) => canDropOnTargetPileCard(side, idx, tvi, payload)}
      />
    ));

  return (
    <div className={`app ${isMobileMode ? 'mobile' : ''} turn-${game.turn} ${dragPayload ? 'is-dragging' : ''}`}>
      <CardDefs />
      <div className="room" aria-hidden="true" />

      <div className="layout">
        <main className="table">
          <div className="felt">
            <section className="side ai-side" aria-label="Opponent">
              {game.aiEnabled ? (
                <OpponentHand count={game.players.ai.hand.length} />
              ) : (
                <Hand
                  owner="ai"
                  label="Opponent hand"
                  cards={game.players.ai.hand}
                  disabled={game.turn !== 'ai' || game.gameOver}
                  onDragStartCard={onDragStartCard}
                  onDragEndCard={onDragEndCard}
                  selectedId={dragPayload?.owner === 'ai' ? dragPayload.cardId : null}
                  onSelectCard={onSelectCard}
                />
              )}
              <div className="piles">{renderPiles('ai', aiPerPileViews)}</div>
            </section>

            <div className="rail" role="status" aria-live="polite">
              <span className={`rail-turn ${game.turn === 'player' ? 'mine' : 'theirs'}`}>{turnText}</span>
            </div>

            <section className="side player-side" aria-label="Your side">
              <div className="piles">{renderPiles('player', playerPerPileViews)}</div>
              <Hand
                owner="player"
                label="Your hand"
                cards={game.players.player.hand}
                disabled={game.turn !== 'player' || game.gameOver}
                onDragStartCard={onDragStartCard}
                onDragEndCard={onDragEndCard}
                selectedId={dragPayload?.owner === 'player' ? dragPayload.cardId : null}
                onSelectCard={onSelectCard}
              />
            </section>
          </div>
        </main>

        <aside className="console">
          <h1 className="title">Caravan</h1>

          <div className="deck" title={`${game.deck.length} cards left in the deck`}>
            <div className="deck-stack" style={{ '--layers': deckLayers }}>
              {game.deck.length > 0 ? (
                Array.from({ length: deckLayers }).map((_, i) => (
                  <Card key={i} faceDown className="deck-card" style={{ '--i': i }} />
                ))
              ) : (
                <div className="deck-empty">Deck empty</div>
              )}
            </div>
            <div className="deck-count"><b>{game.deck.length}</b> in deck</div>
          </div>

          <div className="crt">
            <div className="crt-row crt-turn">&gt; {turnText}</div>
            <div className="crt-scores">
              <div className="crt-side">
                <span className="crt-label">You</span>
                <span className="crt-big">{playerTotals.total}</span>
                <span className="crt-piles">{playerTotals.perPile.map((t, i) => (
                  <span key={i} className={t >= 21 && t <= 26 ? 'ok' : t > 26 ? 'over' : ''}>{t}</span>
                ))}</span>
              </div>
              <div className="crt-side">
                <span className="crt-label">Opponent</span>
                <span className="crt-big">{aiTotals.total}</span>
                <span className="crt-piles">{aiTotals.perPile.map((t, i) => (
                  <span key={i} className={t >= 21 && t <= 26 ? 'ok' : t > 26 ? 'over' : ''}>{t}</span>
                ))}</span>
              </div>
            </div>
            <div className={`crt-row crt-msg ${game.message ? 'has-msg' : ''}`} key={game.moveCount + (game.message || '')}>
              {game.message || (dragPayload ? 'Tap a lit-up spot to play it.' : 'Drag or tap a card in your hand.')}
            </div>
          </div>

          <div className="crt log-panel">
            <h2>Recent plays</h2>
            <ol className="crt-log">
              {game.moveLog.length === 0 && <li>No cards played yet.</li>}
              {game.moveLog.slice(-8).reverse().map((m, i) => (
                <li key={game.moveLog.length - i}>
                  <span className={m.actor === 'ai' ? 'who-ai' : 'who-you'}>{m.actor === 'player' ? 'You' : 'Opp'}</span>
                  {' '}{RANK_NAMES[m.cardRank] || m.cardRank} → {m.target === 'player' ? 'your' : 'their'} {['I', 'II', 'III'][m.pileIndex]}
                </li>
              ))}
            </ol>
          </div>

          <div className="console-buttons">
            <button className="btn primary" onClick={resetGame}>New game</button>
            <label className="toggle">
              <input type="checkbox" checked={game.aiEnabled}
                onChange={(e) => setGame((g) => ({ ...g, aiEnabled: e.target.checked }))} />
              <span>Computer opponent</span>
            </label>
            <label className="toggle">
              <input type="checkbox" checked={isMobileMode} onChange={toggleMobileMode} />
              <span>Compact table</span>
            </label>
            <div className="btn-row">
              <button className="btn" onClick={() => setPanel('rules')}>Rules</button>
              <button className="btn" onClick={() => setPanel('debug')}>Debug</button>
            </div>
          </div>
        </aside>
      </div>

      {panel && (
        <div className="overlay" onClick={() => setPanel(null)}>
          <div className="sheet" role="dialog" aria-label={panel === 'rules' ? 'Rules' : 'Debug'} onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head">
              <h2>{panel === 'rules' ? 'How to play' : 'Self-check'}</h2>
              <button className="btn" onClick={() => setPanel(null)} autoFocus>Close</button>
            </div>
            {panel === 'rules' ? <Rules /> : <DebugPanel game={game} />}
          </div>
        </div>
      )}

      {game.gameOver && winnerBanner && (
        <div className="overlay">
          <div className={`sheet result result-${game.winner}`} role="dialog" aria-label="Game over">
            <h2 className="result-title">{winnerBanner.title}</h2>
            <p>{winnerBanner.line}</p>
            <div className="result-table">
              <div><span>You</span><b>{playerTotals.total}</b><em>{playerTotals.perPile.join(' · ')}</em></div>
              <div><span>Opponent</span><b>{aiTotals.total}</b><em>{aiTotals.perPile.join(' · ')}</em></div>
            </div>
            <button className="btn primary" onClick={resetGame} autoFocus>Deal again</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <MobileProvider>
      <GameContent />
    </MobileProvider>
  );
}