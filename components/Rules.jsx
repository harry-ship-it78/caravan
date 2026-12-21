import React from 'react';

export default function Rules() {
  return (
    <div className="rules">
      <p>Build three caravans. Each one is sold once its value sits between 21 and 26. Sell all three before your opponent does.</p>
      <ul>
        <li>Play one card per turn, then draw from the deck.</li>
        <li>Number cards and Aces (worth 1) add their value to your caravan. Play them onto one of your own caravans.</li>
        <li>After the first two numbers set a direction, a caravan must keep going up or keep going down. Repeating a value is not allowed.</li>
        <li><b>Jack</b> removes the card it is played on. The card stays on the table but scores nothing.</li>
        <li><b>Queen</b> reverses a caravan's direction.</li>
        <li><b>King</b> doubles the number it is played on. Kings stack.</li>
        <li>Picture cards are dropped onto a specific card, on your caravans or your opponent's. Number cards only go on your own.</li>
        <li>Drag a card onto the table, or tap it and then tap where it should go. Every legal spot lights up.</li>
        <li>If both players sell all three caravans on the same turn, the higher total wins.</li>
      </ul>
    </div>
  );
}
