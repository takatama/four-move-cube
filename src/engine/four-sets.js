import { IS, MIRIS, moveGeometry } from "./cube.js";

// Set boundaries come from the solver, never from counting U turns at the front.
export function expandSets(tokens, sets = 1) {
  const prefix = tokens.length - 4 * sets;
  if (!Number.isInteger(sets) || sets < 1 || prefix < 0)
    throw Error("Incomplete four-move set");
  const algorithm = tokens[prefix] === "U" ? IS : MIRIS;
  const side = algorithm === IS ? "right" : "left";
  return tokens.map((token, k) => {
    const index = k - prefix,
      setup = index < 0,
      j = setup ? 0 : index % 4;
    if (!setup && token !== algorithm[j])
      throw Error("Unexpected four-move set");
    return {
      token,
      setup,
      side,
      j,
      sets,
      set: setup ? 0 : Math.floor(index / 4) + 1,
    };
  });
}

// Adjacent faces share the same view when the player swaps hands.
// A real setup turn (including a change of work slot) remains an action.
export function sharedView(previous, move) {
  return (
    previous?.j === 3 &&
    previous.id === move.id &&
    move.setup &&
    previous.side !== move.side &&
    move.token === (previous.side === "right" ? "y" : "y'")
  );
}
export function rebaseYaw(yaw, token) {
  return yaw - (moveGeometry(token).turns * Math.PI) / 2;
}
