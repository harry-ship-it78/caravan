import React, { useCallback, useMemo, useState } from 'react';
import { getCardValue, getCurrentDirectionState, isNumericOrAce } from '../game/rules.js';
import { Card } from './CardArt.jsx';

const NUMERALS = ['I', 'II', 'III'];

// Layout is proportional: vertical values are fractions of the card height
// (--pile-h), horizontal values fractions of the card width (--pile-w), so the
// FO:NV-style stack holds its shape at every card size set in CSS.
const M = { CARD_W: 1, CARD_H: 1, SPINE_STEP: 0.245, FACE_X: 0.33, FACE_Y: 0.08, FACE_DX: 0.2, FACE_DY: 0.062 };
const vy = (f) => `calc(var(--pile-h) * ${f.toFixed(4)})`;
const vx = (f) => `calc(var(--pile-w) * ${f.toFixed(4)})`;

function statusFor(total, count) {
  if (count === 0) return { key: 'empty', label: 'Empty' };
  if (total > 26) return { key: 'over', label: 'Overweight' };
  if (total >= 21) return { key: 'sold', label: 'Sold' };
  return { key: 'building', label: `${21 - total} to go` };
}

export default function Pile({
  owner,
  pileIndex,
  pile,
  pileView,
  dragPayload = null,
  // container drop (numeric only)
  onDropContainer,
  isDropAllowedContainer,
  onCanDropContainer,
  // card drop (face only)
  onDropCard,
  isDropAllowedCard,
  onCanDropCard
}) {
  const { reversed, visibleOrder, total } = pileView;

  const [hoverIdx, setHoverIdx] = useState(null);
  const [dragTargetIdx, setDragTargetIdx] = useState(null);

  // Group the pile into layers: one numeric/ace base followed by its picture cards
  const layers = useMemo(() => {
    const L = [];
    let current = null;
    for (let i = 0; i < visibleOrder.length; i++) {
      const c = visibleOrder[i];
      if (isNumericOrAce(c)) {
        current = { baseIndex: i, faces: [] };
        L.push(current);
      } else {
        if (!current) {
          current = { baseIndex: null, faces: [] };
          L.push(current);
        }
        current.faces.push(i);
      }
    }
    return L;
  }, [visibleOrder]);

  const viewedGroup = useMemo(() => {
    const idx = hoverIdx;
    if (idx == null || idx < 0 || idx >= visibleOrder.length) return new Set();
    const layer = layers.find((l) => l.baseIndex === idx || l.faces.includes(idx));
    if (!layer) return new Set([idx]);
    const group = new Set();
    if (layer.baseIndex != null) group.add(layer.baseIndex);
    layer.faces.forEach((i) => group.add(i));
    return group;
  }, [hoverIdx, layers, visibleOrder.length]);

  const positions = useMemo(() => {
    const pos = visibleOrder.map(() => ({ top: 0, left: 0 }));
    let maxBottom = 0;
    let maxRight = M.CARD_W;
    layers.forEach((layer, li) => {
      const baseY = li * M.SPINE_STEP;
      if (layer.baseIndex != null) {
        pos[layer.baseIndex] = { top: baseY, left: 0 };
        maxBottom = Math.max(maxBottom, baseY + M.CARD_H);
      }
      layer.faces.forEach((cardIdx, k) => {
        const left = M.FACE_X + k * M.FACE_DX;
        const top = baseY + M.FACE_Y + k * M.FACE_DY;
        pos[cardIdx] = { top, left };
        maxBottom = Math.max(maxBottom, top + M.CARD_H);
        maxRight = Math.max(maxRight, left + M.CARD_W);
      });
    });
    return { pos, height: Math.max(maxBottom, M.CARD_H), width: maxRight };
  }, [visibleOrder, layers]);

  const direction = useMemo(() => getCurrentDirectionState(pile.cards), [pile.cards]);
  const status = statusFor(total, visibleOrder.length);

  // Live drop hints while a card is being dragged
  const containerHint = useMemo(() => {
    if (!dragPayload) return null;
    if (!isDropAllowedContainer) return null;
    return onCanDropContainer?.(dragPayload) ? 'ok' : null;
  }, [dragPayload, isDropAllowedContainer, onCanDropContainer]);

  const cardHints = useMemo(() => {
    if (!dragPayload || !isDropAllowedCard) return null;
    return visibleOrder.map((_, idx) => !!onCanDropCard?.(idx, dragPayload));
  }, [dragPayload, isDropAllowedCard, onCanDropCard, visibleOrder]);

  // Container drag-n-drop
  const handleContainerDragOver = useCallback(
    (e) => {
      if (!isDropAllowedContainer) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    },
    [isDropAllowedContainer]
  );

  const handleContainerDrop = useCallback(
    (e) => {
      if (!isDropAllowedContainer) return;
      e.preventDefault();
      const raw = e.dataTransfer.getData('application/json') || e.dataTransfer.getData('text/plain');
      if (!raw) return;
      try {
        const payload = JSON.parse(raw);
        if (onCanDropContainer && !onCanDropContainer(payload)) return;
      } catch { /* ignore */ }
      onDropContainer(raw);
    },
    [isDropAllowedContainer, onDropContainer, onCanDropContainer]
  );

  const handleCardDragOver = useCallback(
    (e, idx) => {
      if (!isDropAllowedCard) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      setDragTargetIdx(idx);
    },
    [isDropAllowedCard]
  );

  const handleCardDragLeave = useCallback(() => setDragTargetIdx(null), []);

  const handleCardDrop = useCallback(
    (e, idx) => {
      if (!isDropAllowedCard) return;
      e.preventDefault();
      setDragTargetIdx(null);
      const raw = e.dataTransfer.getData('application/json') || e.dataTransfer.getData('text/plain');
      if (!raw) return;
      try {
        const payload = JSON.parse(raw);
        if (onCanDropCard && !onCanDropCard(idx, payload)) return;
      } catch { /* ignore */ }
      onDropCard(idx, raw);
    },
    [isDropAllowedCard, onDropCard, onCanDropCard]
  );

  const dirLabel =
    direction.direction === 'up' ? 'Ascending'
    : direction.direction === 'down' ? 'Descending'
    : direction.last != null ? 'Any direction'
    : '';

  return (
    <div
      className={`pile pile-${owner} status-${status.key} ${containerHint ? 'drop-ok' : ''}`}
      onDragOver={handleContainerDragOver}
      onDrop={handleContainerDrop}
      onClick={() => {
        // tap-to-play: a selected number/Ace goes onto this caravan
        if (containerHint && dragPayload) onDropContainer(JSON.stringify(dragPayload));
      }}
      aria-label={`${owner === 'player' ? 'Your' : 'Opponent'} caravan ${NUMERALS[pileIndex]}, value ${total}`}
    >
      <div className="tally">
        <span className="tally-num">{NUMERALS[pileIndex]}</span>
        <span className="tally-score">{total}</span>
        <span className="tally-note">
          <span className="tally-status">{status.label}</span>
          {dirLabel && (
            <span className="tally-dir" title={`${dirLabel}${direction.last != null ? `, last value ${direction.last}` : ''}${reversed ? ', reversed by a Queen' : ''}`}>
              {direction.direction === 'up' ? '▲' : direction.direction === 'down' ? '▼' : '–'} {direction.last ?? ''}
            </span>
          )}
        </span>
      </div>

      <div
        className="pile-cards"
        style={{ height: vy(positions.height), width: vx(positions.width) }}
        onPointerLeave={() => setHoverIdx(null)}
      >
        {visibleOrder.length === 0 && (
          <div className="pile-empty" />
        )}

        {visibleOrder.map((card, idx) => {
          const classes = ['pile-card', 'deal-in'];
          if (!isNumericOrAce(card)) classes.push('face');
          if (dragTargetIdx === idx) classes.push(cardHints?.[idx] ? 'target-hover' : 'target-bad');
          if (cardHints?.[idx]) classes.push('target-ok');
          if (viewedGroup.has(idx)) classes.push('viewed');
          if (card.removed) classes.push('removed');

          return (
            <Card
              key={card.id}
              card={card}
              className={classes.join(' ')}
              style={{
                top: vy(positions.pos[idx].top),
                left: vx(positions.pos[idx].left),
                zIndex: idx + 1 + (viewedGroup.has(idx) ? 200 : 0),
              }}
              title={titleFor(card)}
              onPointerEnter={() => setHoverIdx(idx)}
              onPointerLeave={() => setHoverIdx(null)}
              onDragOver={(e) => handleCardDragOver(e, idx)}
              onDragLeave={handleCardDragLeave}
              onDrop={(e) => handleCardDrop(e, idx)}
              onClick={(e) => {
                // tap-to-play: a selected picture card goes onto this card
                if (cardHints?.[idx] && dragPayload) {
                  e.stopPropagation();
                  onDropCard(idx, JSON.stringify(dragPayload));
                }
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

function titleFor(card) {
  if (card.removed) return `${card.rank} — removed by a Jack, scores nothing`;
  if (card.rank === 'A') return 'Ace — worth 1';
  if (card.rank === 'J') return 'Jack — removed the card beneath it';
  if (card.rank === 'Q') return 'Queen — reversed the direction';
  if (card.rank === 'K') return 'King — doubles the card beneath it';
  return `${card.rank} — worth ${getCardValue(card)}`;
}
