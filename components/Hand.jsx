import React from 'react';
import { formatSuitGlyph, getCardValue } from '../game/rules.js';
import { Card } from './CardArt.jsx';

function describe(card) {
  const glyph = formatSuitGlyph(card.suit);
  const what =
    card.rank === 'A' ? 'Ace, worth 1'
    : card.rank === 'J' ? 'Jack, removes the card it is played on'
    : card.rank === 'Q' ? 'Queen, reverses the caravan direction'
    : card.rank === 'K' ? 'King, doubles the card it is played on'
    : `worth ${getCardValue(card)}`;
  return `${card.rank}${glyph} — ${what}`;
}

export default function Hand({ owner, cards, disabled, label = 'Hand', onDragStartCard, onDragEndCard, selectedId, onSelectCard }) {
  const onDragStart = (e, card) => {
    if (disabled) {
      e.preventDefault();
      return;
    }
    const payload = { source: 'hand', owner, cardId: card.id };
    const json = JSON.stringify(payload);
    e.dataTransfer.setData('application/json', json);
    e.dataTransfer.setData('text/plain', json);
    e.dataTransfer.effectAllowed = 'move';
    onDragStartCard?.(payload);
  };

  const n = cards.length;
  return (
    <div className={`hand hand-${owner} ${disabled ? 'disabled' : ''}`} aria-label={label}>
      <div className="hand-fan">
        {cards.map((card, i) => {
          const t = n > 1 ? i / (n - 1) - 0.5 : 0; // -0.5 .. 0.5
          const style = {
            '--rot': `${t * 14}deg`,
            '--lift': `${Math.abs(t) * 14}px`,
            zIndex: i + 1,
          };
          return (
            <div className="hand-slot" key={card.id} style={style}>
              <Card
                card={card}
                className={`hand-card draggable deal-in ${selectedId === card.id ? 'selected' : ''}`}
                draggable={!disabled}
                role="button"
                tabIndex={disabled ? -1 : 0}
                aria-pressed={selectedId === card.id}
                onClick={() => !disabled && onSelectCard?.({ source: 'hand', owner, cardId: card.id })}
                onKeyDown={(e) => {
                  if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onSelectCard?.({ source: 'hand', owner, cardId: card.id });
                  }
                }}
                onDragStart={(e) => onDragStart(e, card)}
                onDragEnd={() => onDragEndCard?.()}
                title={describe(card)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function OpponentHand({ count }) {
  const slots = Array.from({ length: count });
  return (
    <div className="opp-hand" aria-label={`Opponent holds ${count} cards`}>
      {slots.map((_, i) => {
        const t = count > 1 ? i / (count - 1) - 0.5 : 0;
        return (
          <div className="opp-slot" key={i} style={{ '--rot': `${-t * 12}deg`, '--lift': `${Math.abs(t) * 10}px` }}>
            <Card faceDown className="opp-card" />
          </div>
        );
      })}
    </div>
  );
}
