// A 24 × 24 pixel sprite sheet drawn at display resolution for the profile JPEG field.
const species = ["Cat", "Panda", "Fox", "Frog", "Bunny", "Bear"];
const looks = [
  "Classic",
  "Studio",
  "Crown",
  "Arcade",
  "Skater",
  "Scholar",
  "Cosmic",
];
export const spriteName = (i: number) =>
  looks[Math.floor(i / 6)] + " " + species[i % 6];
const memo: string[] = [];
export function sprite(i: number) {
  if (memo[i]) return memo[i];
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 336;
  const c = canvas.getContext("2d")!;
  c.scale(14, 14);
  const k = i % 6,
    style = Math.floor(i / 6);
  const [bg, accent] = [
    ["#ffc64c", "#e84837"],
    ["#53deb8", "#24589a"],
    ["#fc92aa", "#b52e61"],
    ["#bfaaff", "#5635bb"],
    ["#8ad4ff", "#e65436"],
    ["#ff9b58", "#167760"],
    ["#343064", "#af66ff"],
  ][(style + k * 3) % 7];
  const ink = "#201e30",
    milk = "#fff5dc",
    fur = ["#8983ab", milk, "#ff7737", "#84ce57", "#f2b1c6", "#bb744a"][k];
  const box = (x: number, y: number, w: number, h: number, s: string) => {
    c.fillStyle = s;
    c.fillRect(x, y, w, h);
  };
  const pair = (x: number, y: number, w: number, h: number, s: string) => {
    box(x, y, w, h, s);
    box(24 - x - w, y, w, h, s);
  };
  box(0, 0, 24, 24, bg);
  pair(2, 13, 1, 1, milk);
  pair(3, 3, 1, 3, milk);
  pair(2, 4, 3, 1, milk);
  box(5, 20, 14, 4, ink);
  box(6, 21, 12, 3, accent);
  pair(8, 21, 2, 2, milk);
  if (k === 4) {
    pair(6, 1, 4, 8, ink);
    pair(7, 2, 2, 7, "#ff7999");
  } else if (k === 0 || k === 2) {
    pair(4, 4, 3, 7, ink);
    pair(6, 5, 2, 4, ink);
    pair(5, 6, 2, 4, "#ffac99");
  } else {
    pair(4, 5, 5, 6, ink);
    pair(5, 4, 3, 1, ink);
    pair(5, 6, 3, 3, k === 1 ? ink : fur);
  }
  box(6, 6, 12, 15, ink);
  box(4, 8, 16, 12, ink);
  box(3, 10, 18, 8, ink);
  box(6, 7, 12, 13, fur);
  box(5, 9, 14, 10, fur);
  box(4, 11, 16, 6, fur);
  if (k === 0) {
    pair(4, 13, 2, 1, "#5e577a");
    pair(4, 15, 2, 1, "#5e577a");
    box(11, 7, 2, 3, "#5e577a");
  }
  if (k === 2) {
    pair(4, 14, 4, 3, milk);
    pair(5, 16, 5, 2, milk);
  }
  if (k === 1) {
    pair(6, 10, 5, 6, ink);
    pair(7, 11, 3, 3, milk);
  }
  if (k === 3) {
    pair(6, 8, 5, 5, milk);
    pair(7, 9, 2, 3, ink);
    box(8, 16, 8, 1, ink);
    pair(7, 15, 1, 1, ink);
  } else {
    pair(7, 11, 2, 3, ink);
    pair(7, 11, 1, 1, milk);
    box(8, 15, 8, 4, milk);
    box(10, 15, 4, 1, ink);
    box(11, 16, 2, 1, ink);
    pair(10, 17, 1, 1, ink);
  }
  pair(5, 15, 2, 1, "#ef766c");
  switch (style) {
    case 1:
      pair(3, 8, 2, 7, ink);
      pair(2, 11, 4, 6, ink);
      pair(3, 12, 2, 4, accent);
      box(6, 5, 12, 2, ink);
      break;
    case 2:
      box(7, 4, 10, 4, ink);
      pair(7, 2, 2, 3, ink);
      box(11, 1, 2, 4, ink);
      box(8, 5, 8, 2, "#ffbf25");
      pair(8, 3, 1, 3, "#ffe577");
      box(11, 3, 2, 3, "#ffe577");
      box(11, 5, 2, 2, accent);
      break;
    case 3:
      box(4, 10, 16, 2, ink);
      pair(5, 12, 6, 2, ink);
      pair(6, 14, 4, 1, ink);
      pair(6, 12, 1, 1, milk);
      pair(7, 11, 1, 1, milk);
      break;
    case 4:
      box(6, 4, 12, 5, ink);
      box(8, 3, 8, 1, ink);
      box(7, 5, 10, 3, accent);
      box(4, 8, 16, 2, ink);
      box(5, 8, 14, 1, accent);
      box(11, 5, 2, 2, milk);
      break;
    case 5:
      pair(5, 10, 6, 1, ink);
      pair(5, 14, 6, 1, ink);
      pair(5, 11, 1, 3, ink);
      pair(10, 11, 1, 3, ink);
      box(11, 11, 2, 1, ink);
      box(10, 21, 4, 2, ink);
      break;
    case 6:
      box(3, 9, 18, 6, ink);
      box(4, 10, 16, 4, "#38326b");
      pair(6, 11, 4, 2, "#70ffdb");
      pair(2, 10, 2, 4, milk);
      box(11, 2, 2, 5, ink);
      box(10, 1, 4, 3, accent);
      break;
  }
  return (memo[i] = canvas.toDataURL("image/jpeg", 0.95));
}
