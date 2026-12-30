export const ui = {
  trailer: [
    "Four Moves at a Time — Your first corner",
    "Progress",
    "Toggle sound",
    "One corner. Four moves.",
    "Drag to take a peek",
    "No memorization needed.",
    "Try it now",
    "On the left",
    "On the right",
    "Tap or swipe the lit edge",
    "It may look scrambled for a moment. Keep going.",
    "One more set",
    "Ready to try a real cube?",
    "Scan my cube",
    "Watch the full lesson",
    "Explore magnetic cubes",
    "Try again",
    "Close",
    "A lighter touch.",
    "A magnetic speed cube turns easily and clicks into place. Look for a starter model with smooth, predictable turns.",
    "Magnetic starter model",
    "3×3 speed cube",
    "Magnets help each turn settle into place",
    "Stickerless pieces keep their color",
    "Typical price",
    "About ¥1,000–1,500",
    "Browse on Amazon Japan",
    "Choose a model from the search results.",
    "Which side shows white?",
    "Right four",
    "Right side complete",
    "Left four",
    "Left side complete",
    "The finishing touch",
    "One set to go",
    "All six faces solved!",
    "Look for white on the right.",
    "Look for white on the left.",
  ],
  scan: [
    "Close",
    "Scan three faces — Four Moves at a Time",
    "1 · First three",
    "2 · Other three",
    "Fit any corner to the Y inside the hexagon.",
    "Two views, three faces each",
    "Start at any corner. Use the rear camera or select two photos, one at a time.",
    "Start camera",
    "Choose photo",
    "Camera off",
    "Faces: --",
    "Match: --/54",
    "A center from the first view is visible. Show the other three faces.",
    "Hold still to capture",
    "Waiting",
    "Capture three faces (1/2)",
    "Retake second view",
    "Reset",
    "Auto: ON",
    "Choose another photo",
    "Reset position",
    "Drag to position, adjust the zoom, then capture.",
    "Zoom",
    "3D test cube",
    "1 · Front corner",
    "2 · Opposite corner",
    "Rotate 120°",
    "Shuffle",
    "Lighting",
    "Daylight (6500K)",
    "Warm light (2700K)",
    "Strong side shadow",
    "Glare and warm shadows",
    "White logo: ON",
    "Settings & tests",
    "Camera",
    "Photo",
    "3D simulator",
    "Western (white opposite yellow)",
    "Japanese (white opposite blue)",
    "Copy colors",
    "Debug data",
    "Try the simulator",
    "Guide size",
    "Viewing angle",
    "Perspective",
    "Normal",
    "Scan data (JSON)",
    "Piece and parity check",
    "Waiting (0/54)",
    "Correction: ON",
    "After both views, the solver checks all 20 pieces, their orientations and permutation parity.",
    "Unfolded cube",
    "Pick a color and tap a square to correct it. ✦",
    "Auto-corrected",
    "3D preview",
    "Drag to rotate",
    "CIELAB color plot",
    "White",
    "Yellow",
    "Green",
    "Blue",
    "Red",
    "Orange",
    "Unknown",
    "Turn the whole cube over.",
    "A face from the first view is visible. Show the opposite corner.",
    "Fit the other three faces inside the guide.",
    "Other three faces detected. Hold still.",
    "Fit all three faces inside the guide.",
    "Three faces detected. Hold still.",
    "Waiting for a frame.",
    "First view saved. Show the opposite corner.",
    "Six faces captured. Corrected ${state.repairedSlots.length} squares.",
    "Six faces captured. Check the colors below.",
    "First view saved. Ready for the second.",
    "Logo filtered",
    "Paint ${COLOR_META[col].ja} (${col})",
    "${face} center",
    "Corrected: ${rep.from} → ${rep.to}",
    "Corrected",
    "Scanning (${scanned}/54)",
    "Check counts (${COLOR_META[c].ja}: ${counts[c]})",
    "Invalid corner colors",
    "Invalid edge colors",
    "20 pieces consistent",
    "Start solving my cube",
    "Compare the net with your cube. Hold yellow up and blue toward you.",
    "Lessons require the Western color scheme.",
    "Correct the colors below or scan again.",
    "Correction: ${state.useCubieSolver ? 'ON' : 'OFF'}",
    "The piece and parity check corrected ${state.repairedSlots.length} squares, marked in blue.",
    "All 20 pieces passed the parity check without correction.",
    "Correction off. Showing nine squares of each color.",
    "Match: ${match}/54 (${Math.round((match / 54) * 100)}%)",
    "Capture other faces (2/2)",
    "Turn the whole cube over. Hold the opposite corner still.",
    "Start another scan",
    "Six faces captured. Check the net or retake the second view.",
    "+a* Red",
    "-a* Green",
    "+b* Yellow",
    "-b* Blue",
    "Live camera",
    "Camera unavailable. Try a photo or the simulator.",
    "Photo · Align and capture",
    "Choose a photo",
    "3D simulator",
    "Manual capture",
    "Auto: OFF",
    "Manual capture",
    "Faces: ${c1}·${c2}·${c3}",
    "Photo: ${file.name}",
    "Drag and zoom to align the photo, then capture.",
    "Scan reset (0/54)",
    "Align the photo and capture manually.",
    "Rotated ${(state.sim.twistIdx % 3) * 120}°",
    "Cube shuffled",
    "White logo: ${state.sim.whiteLogo ? 'ON' : 'OFF'}",
    "Wide",
    "Telephoto",
    "Colors copied: ${str.slice(0, 18)}...",
    "Partial scan snapshot",
    "Debug data copied",
    "Debug data is available below.",
  ],
  learn: [
    "Four Moves at a Time — Learn",
    "Four Moves at a Time",
    "Practice with your cube ↗",
    "Animated 3×3 cube",
    "Seek",
    "Previous scene",
    "Play",
    "Next scene",
    "Sound on",
    "Speed",
    "Solve all six faces",
    "Follow along with the example.",
    "Watch the highlighted pieces.",
    "Choose chapter",
    "↺ Replay",
    "Practice this move ↗",
    "Choose scene",
    "Original method",
    "Lesson by Hirokazu Takatama",
    "English captions",
    "Sound off",
    "Audio unavailable. Refresh to try again.",
    "Pause",
    "White in front",
    "Bottom corner",
    "Yellow edge",
    "Preview · Just watch",
    "Compare",
    "White faces down",
    "Paired on top",
    "Yellow at the back",
    "",
    "Swap front + right · 1 set",
    "It will come back",
    "Keep your grip",
    " moves",
    "Four white petals",
    "White cross below",
    "Fill three slots, keep one free",
    "Yellow cross on top",
    "Match all four side colors",
    "Find each corner’s home",
    "Solve all six faces",
    "All four match!",
    "/ 3 pairs",
    "Left four",
    "Right four",
    "✓ Now at left and back",
    "✓ Move to left and back",
    "✓ Opposite edges match",
    "✓ Adjacent edges match",
    "Inner: edge · Outer: center",
    "Top left once",
    "Left",
    " four",
    "Same two",
    "and",
    "All four",
    "Opposite",
    "Adjacent",
    " match",
    "Edge",
    "Center",
    " edge: ",
    ", center: ",
    "× Move the petal aside",
    "× Clear the yellow edge",
    " sets",
    "Front",
  ],
  practice: [
    "Four Moves at a Time — Practice",
    "Help",
    "Set up",
    "← Watch lesson",
    "Your first solve",
    "Guide",
    "Steps",
    "Guide scene",
    "Reset view",
    "3D cube. Drag to look around.",
    "Drag to look around",
    "Cube net",
    "Seek",
    "Back",
    "Preview move",
    "Next move",
    "Play set",
    "Auto",
    "0.5×",
    "0.75×",
    "1.0×",
    "1.5×",
    "2.0×",
    "Saved on this device",
    "Restart",
    "171-move guide",
    "Example cube",
    "My cube",
    "Practice cube",
    "Custom setup",
    "Four-move drill",
    "Right",
    "Repeat six sets to return to the starting position.",
    "Turn with the arrow",
    "Show turn",
    "Check above",
    "Preview path",
    "Progress cannot be saved here",
    "Resume",
    "Your practice is saved",
    " (skip)",
    "Drill complete",
    "Cube solved!",
    "Six sets brought you back to the start.",
    "Each face is now a single color.",
    "Start with a solved cube to learn the rhythm.",
    "Well done",
    "Regrip",
    " set ·",
    " sets",
    "Next move",
    "Ready for a lesson?",
    "Congratulations!",
    "Check all six faces on the cube net.",
    "Your turn",
    "Which four moves?",
    "Choose a side before you turn.",
    "Play last ",
    "Keep your grip",
    "Temporary changes are normal (",
    "/6 sets)",
    "Only turn the bottom between sets",
    "Turn the whole cube as one piece.",
    "Done",
    "Move",
    "New practice",
    "Mute voice",
    "Enable voice",
    "90 degrees",
    "four moves",
    "four moves",
    "No voice",
    "Check your device’s English speech settings.",
    "Voice guide",
    "Speech is unavailable in this browser.",
    "Voice guide on.",
    "Current position",
    "Match the top and front centers. The middle row shows left, front, right and back.",
    "Correct my cube",
    "Enter the six faces of your own cube.",
    "Scan with camera",
    "Enter colors manually",
    "Use the example",
    "Shuffle a cube",
    "Right four",
    "Left four",
    "Use notation",
    "Start with yellow up and blue toward you. Separate moves with spaces.",
    "Example R U R\\' F2",
    "Apply",
    "Turn off side quiz",
    "Try the side quiz",
    "Choose Guide to explore 91 scenes and 171 moves. Choose Resume to return. Try Next move. Follow the bright edge in the daisy. Purple arcs preview where a piece goes. A red × means move the top first. Rings mark colors, outlines mark pieces and dotted lines show destinations.",
    "Use Set up to enter your cube. Centers have one color, edges have two, and corners have three.",
    "Play set finishes the current four moves. Try the side quiz to decide for yourself. Preview shows one move and returns. Back only changes the screen, so undo the turn on your cube too.",
    "Reset view restores the camera. Use Cube net to fix a mismatch.",
    "Skipping steps changes the screen only. Voice uses your device. A new lesson replaces the saved one.",
    "Based on Conrad Rider’s ",
    ".",
    "Enter all six faces",
    "Hold yellow up, blue in front and red on the right. Pick a color and paint each square.",
    "Previous face",
    "Fill with center color",
    " center facing you. ",
    "Yellow",
    " center on top.",
    " square",
    "Unfilled",
    "Start solving",
    "Next face",
    "Invalid position",
    "Please check the scanned colors.",
    "FX off",
    "FX on",
    "Keep holding your cube the same way. These are alternate views.",
    "Got it",
    "A different corner faces down",
    "Check the result",
    "Front view",
    "From below",
    "From above",
    "Play both sets",
    "Replay",
    "Compare",
    "Look again at ",
    "yellow in front",
    ".",
    "Answer",
    "Choosing a side",
    "To pair, use the side of the lower corner.",
    "To insert, use the side showing white in front.",
    "To lift yellow, use the side showing yellow in front.",
    "Two examples from the guide.",
    "Show destination",
    "Between two centers",
    " centers are circled. Dots mark the slot between them.",
    "From the front",
    "From the slot",
    "Why move aside?",
    "Protect the petal",
    "On the right, skipping the top turn knocks a petal out.",
    "Current top",
    "Without clearing",
  ],
};
export const lessons = {
  1: ["Yellow on top", "Hold the cube with the yellow center on top."],
  2: [
    "Find a white edge",
    "A piece with two colors is an edge. Follow the bright white one.",
  ],
  3: ["Lift the right side", "Turn the right side up."],
  4: [
    "Bring white forward",
    "Turn the front to move the white edge into the middle layer.",
  ],
  5: ["Lift the left side", "Now turn the left side up."],
  7: [
    "Protect a petal",
    "If we lift this edge now, we will knock out the petal above it.",
  ],
  8: ["Clear a space", "Turn the top to move the petal out of the way."],
  9: ["Lift into the gap", "Lift white into the empty space."],
  10: ["Four petals", "Lift the left side. That makes four petals."],
  11: [
    "Look at the side",
    "Notice how the red side of this petal matches the center below.",
  ],
  12: ["Drop red", "Once they match, turn the front halfway around."],
  13: [
    "Next petal",
    "Turn the whole cube to bring the next petal to the front.",
  ],
  14: ["Match orange", "Turn the lower two layers together to line up orange."],
  15: ["Drop orange", "They match. Make a half turn."],
  16: ["Bring blue forward", "Now bring blue to the front."],
  17: ["Drop blue", "Blue already matches. Send it down."],
  18: ["Last petal", "Green is the last one."],
  19: ["Match green", "Turn the lower two layers to match green."],
  20: ["Finish the cross", "Send the last white edge down."],
  "21-intro": [
    "Meet the slots",
    "The dotted outlines mark the slots. Look at the front first.",
  ],
  21: [
    "Pick two centers",
    "Choose two neighboring centers. The space between them is your target.",
  ],
  22: [
    "Find the corner",
    "Corners have three colors. Find the one with white and both chosen colors.",
  ],
  24: [
    "Above the slot",
    "Turn the top to place that corner directly above its slot.",
  ],
  25: ["Right four", "Try the right four with me, slowly."],
  26: [
    "Follow four beats",
    "Top left. Right side up. Top right. Right side down.",
  ],
  27: [
    "Check white",
    "Repeat until white faces down. Here we can stop already.",
  ],
  "28-align": [
    "Find the edge",
    "Look for the edge in the top layer. It is already at the front.",
  ],
  28: [
    "Match the center",
    "Keep the top still and bring the matching center under the edge.",
  ],
  29: [
    "Left four",
    "Use the left four to join the top edge and the lower corner.",
  ],
  30: [
    "Mirror the beats",
    "Top right. Left side up. Top left. Left side down.",
  ],
  31: [
    "Face the white sticker",
    "Once the pair is above its slot, turn the cube so white faces you.",
  ],
  32: ["First pair", "White is on the right. Use the right four."],
  33: ["Second slot", "Find the edge and corner for the dotted slot."],
  34: ["Free the corner", "It is buried. Bring it up with the right four."],
  35: [
    "Position the corner",
    "Bring it above the slot, then turn the cube so you can see white.",
  ],
  36: [
    "Insert the corner",
    "White is on the right. Use the right four to drop the corner.",
  ],
  37: ["Line up the edge", "Turn the top to match the edge with its center."],
  38: [
    "Join the pair",
    "The lower corner is on the right. Join them with the right four.",
  ],
  39: ["Face white", "Turn the whole cube so white faces you."],
  40: ["Second pair", "White is on the left. Use the left four."],
  "41-slot": ["Third slot", "This gap is our next target."],
  41: ["White on top", "This time white faces up."],
  42: [
    "Repeat the right four",
    "Keep the slot at front right. Repeat the right four until white faces down.",
  ],
  43: ["Match blue", "Line up the blue side of the edge with the blue center."],
  44: [
    "Lift the corner",
    "Bring up the lower right corner with the right four.",
  ],
  45: ["Find white", "Turn the whole cube. White is now on the left."],
  46: ["Third pair", "The left four put our third pair in place."],
  47: ["Use the open slot", "We will use the slot we left open."],
  48: [
    "Look above",
    "Bring the yellow sticker in the middle to the front. Check the space above it.",
  ],
  49: ["Lift yellow", "Use the right four to bring yellow up."],
  50: [
    "No yellow in the middle",
    "Put the open slot at front right. Clear yellow from above it if needed.",
  ],
  51: [
    "Bring an edge down",
    "Green is on top. Use the right four to move this edge into the middle.",
  ],
  52: ["Face yellow", "Turn the cube so the yellow sticker faces you."],
  53: [
    "Protect yellow",
    "If the sticker above is yellow, turn the top to move it aside.",
  ],
  54: ["Yellow cross", "Lift with the left four. There is our yellow cross."],
  55: ["Set the open slot", "Bring the open slot back to front right."],
  56: [
    "Find two matches",
    "Find two edges matching their centers. If all four match, go to the next step.",
  ],
  57: [
    "Opposite edges",
    "Front and back match. One set goes like this: right four, top left, right four.",
  ],
  58: ["First four", "Do the right four."],
  59: ["One top turn", "Turn the top left once."],
  60: ["Second four", "Do the right four again."],
  61: ["Adjacent edges", "Turn the top. Now the front and left match."],
  62: [
    "Move to left and back",
    "Follow those two edges to the left and back. It is fine if the colors no longer match.",
  ],
  63: ["Swap two edges", "Right four. Top left once. Right four."],
  64: ["Four matches", "Turn the top to match all four sides."],
  65: [
    "White on top",
    "Put white on top with the remaining white corner slot at front right.",
  ],
  66: [
    "Keep your grip",
    "From here, only use the right four and bottom turns.",
  ],
  67: [
    "Find yellow",
    "If this corner has white, bring up a yellow corner from below.",
  ],
  68: [
    "Choose a corner",
    "Bring a corner that does not match its neighboring edges to the lower front right.",
  ],
  69: ["Keep going", "It is normal for other pieces to move out of place."],
  70: [
    "Read the colors",
    "Look at the two colors besides yellow: red and blue.",
  ],
  71: [
    "Find its home",
    "Turn the bottom so the red and blue edges surround the front right corner.",
  ],
  72: [
    "Send yellow down",
    "Use the right four to turn this corner’s yellow sticker down.",
  ],
  73: [
    "Orange and green",
    "Next comes orange and green. Only turn the bottom layer.",
  ],
  74: [
    "Follow this corner",
    "Repeat the right four until yellow on this corner faces down.",
  ],
  75: ["Back on top", "Once more. The corner we are tracking comes back up."],
  76: [
    "A different yellow",
    "That yellow belongs to a different corner. Follow the orange and green one.",
  ],
  77: [
    "Check again",
    "One more right four. Now the correct yellow faces down.",
  ],
  78: [
    "Last misplaced corner",
    "Bring the last corner that does not match its neighbors to front right.",
  ],
  79: [
    "Restore the upper layers",
    "Repeat the right four until the upper layers match except at the top front right corner.",
  ],
  80: [
    "Align the bottom",
    "Turn the bottom to match the edges to their centers.",
  ],
  81: [
    "Last two corners",
    "Top front right and bottom back left. We need them on the same face.",
  ],
  82: [
    "Bring them together",
    "Turn the front halfway to bring the top corner down.",
  ],
  83: [
    "White and yellow",
    "The corner we moved has white. The other has yellow. Use the right four to face each down.",
  ],
  84: ["Start with white", "Bring the white corner to front right."],
  85: ["Two sets", "Do the right four twice, until white faces down."],
  86: [
    "Keep your grip",
    "Bring the next corner to front right without turning the whole cube.",
  ],
  87: [
    "Four sets",
    "Do the right four four times until yellow faces down. Keep going if the top looks wrong.",
  ],
  88: [
    "Restore the bottom",
    "Return the bottom layer to its starting position.",
  ],
  89: [
    "Undo the setup",
    "If you made a half turn to prepare, repeat it on the same face.",
  ],
  90: ["Cube solved", "All six faces solved. Congratulations!"],
};
export const chapters = [
  "Daisy",
  "White cross",
  "Three pairs",
  "Yellow cross",
  "Match edges",
  "Place corners",
  "Twist corners",
];
export const goals = [
  "Start with a daisy. Arrange four white petals around the yellow center.",
  "Make a white cross below. Each edge should also match the center on its side.",
  "Pair an edge and a corner in three slots. Leave the fourth slot free.",
  "Make a yellow cross on top. Leave the corners for later.",
  "Line up the side color of each yellow edge with the center below it.",
  "Use the three colors on each corner to find its home.",
  "Turn the last corners into place to finish all six faces.",
];
export const asides = {
  insert:
    "Look at the front. White on the right? Use the right four. White on the left? Use the left four.",
  pair: "To make a pair, follow the lower corner. Use the four moves on its side.",
  yellow:
    "Look for yellow on the front of the middle layer. Clear the space above, then use the four moves on that side.",
  cross: "Look underneath. You made a white cross!",
};
export const wins = [
  "Daisy complete",
  "White cross complete",
  "Three pairs in place",
  "Yellow cross complete",
  "Four edges matched",
  "Corners in place",
  "All six faces solved!",
];
export const names = {
  W: "White",
  Y: "Yellow",
  B: "Blue",
  G: "Green",
  R: "Red",
  O: "Orange",
};
export const faces = {
  U: "Top",
  D: "Bottom",
  F: "Front",
  R: "Right",
  B: "Back",
  L: "Left",
};
export function instruction(move) {
  const [layer, cw, ccw] = {
    U: ["Top", "left", "right"],
    D: ["Bottom", "right", "left"],
    Dw: ["Lower two layers", "right", "left"],
    R: ["Right side", "up", "down"],
    L: ["Left side", "down", "up"],
    F: ["Front", "clockwise", "counterclockwise"],
    B: ["Back", "clockwise from behind", "counterclockwise from behind"],
    x: ["Whole cube", "away", "toward you"],
    y: ["Whole cube", "left", "right"],
    z: ["Whole cube", "clockwise", "counterclockwise"],
  }[move.replace(/[2']/g, "")];
  return (
    layer +
    " · " +
    (move.endsWith("2")
      ? "half turn"
      : (move.endsWith("'") ? ccw : cw) + " 90°")
  );
}
export function preview(p) {
  if (p.kind === "space")
    return p.blocked
      ? "× Clear yellow above"
      : "Clear above · lands at the back";
  return p.blocked
    ? "× Move the petal aside"
    : {
        lift: "White goes here",
        drop: "Half turn down",
        corner: "Corner destination",
      }[p.kind];
}
function coaching(b) {
  const r = b.rule || "";
  const side = b.hand === "Right" ? "right" : "left";
  if (b.warning)
    return "That is a different yellow corner. Keep tracking the highlighted one.";
  if (b.j > 0)
    return b.j === 3
      ? "Finish this set. Keep your grip."
      : "Continue the " + side + " four without regripping.";
  if (b.compare)
    return {
      pair: "Use the side of the lower corner.",
      insert: "Use the side showing white in front.",
      yellow: "Clear the space above yellow and lift it on the same side.",
    }[b.compare];
  if (b.scene) return lessons[b.scene][1];
  if (b.preview?.blocked)
    return "Move the top first so the piece above stays safe.";
  if (b.grip) return "Rotate the entire cube. Keep all three layers together.";
  if (b.step === 0)
    return b.token.startsWith("U")
      ? "Make space for the next white petal."
      : "Bring the white edge up to the yellow center.";
  if (b.step === 1)
    return b.token === "F2"
      ? "Send the matching petal down."
      : "Match the side of the petal to the center below.";
  if (b.step === 2) {
    if (r.startsWith("extract"))
      return "Free the buried piece with the " + side + " four.";
    if (r.startsWith("insert-pair"))
      return "Keep the pair together as it enters the slot.";
    if (r === "insert-corner-up")
      return "White faces up. Repeat until it faces down.";
    return b.hand
      ? "Use the " + side + " four to place the corner."
      : "Align the highlighted piece with its slot.";
  }
  if (b.step === 3)
    return b.hand
      ? "Use the open slot to move the yellow edge."
      : "Keep yellow clear of the opening.";
  if (b.step === 4)
    return r.startsWith("exchange")
      ? "One set: right four, top left, right four."
      : "Line up the edge colors with their centers.";
  if (b.step === 5)
    return b.hand
      ? "Keep your grip. Follow the same corner until yellow faces down."
      : "Turn only the bottom to bring the correct spot to front right.";
  if (r.includes("diagonal"))
    return r.startsWith("undo")
      ? "Undo the setup turn."
      : "Bring the two corners onto one face.";
  return b.hand
    ? "Repeat the right four to orient this corner."
    : "Move only the bottom layer between sets.";
}
export function englishPlan(beats) {
  let result;
  return beats.map((raw) => {
    const b = {
      ...raw,
      hand: raw.hand
        ? raw.hand === "右" || raw.hand === "Right"
          ? "Right"
          : "Left"
        : "",
      caption: instruction(raw.token),
    };
    b.voice = b.caption;
    b.why = coaching(b);
    if (b.intro)
      b.intro = b.slot
        ? "Find the slot between " +
          [...b.slot].map((c) => names[c]).join(" and ") +
          "."
        : goals[b.step];
    if (b.quiz)
      b.quiz = {
        insert: "Which side shows white?",
        pair: "Which side holds the lower corner?",
        yellow: "Which side shows yellow?",
      }[b.compare];
    if (b.landing)
      b.landing = {
        ...b.landing,
        text: result || "Check where the piece landed.",
      };
    result = b.result = b.result
      ? b.warning
        ? b.why
        : b.scene
          ? lessons[b.scene][1]
          : b.goalColor
            ? names[b.goalColor] + " faces down."
            : [
                "Check the new white petal.",
                "Check the white edge underneath.",
                "Check the edge and corner.",
                "Check yellow on top.",
                "Check the four side colors.",
                "Check the position of this corner.",
                "Check the corner underneath.",
              ][b.step]
      : null;
    return b;
  });
}
export const recordings = [
  ...goals.map((voice, i) => ({ id: "goal" + (i + 1), voice })),
  ...Object.entries(lessons).map(([id, [, voice]]) => ({ id, voice })),
  ...Object.entries(asides).map(([id, voice]) => ({ id, voice })),
];
