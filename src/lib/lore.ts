// The mythology of the hunt. Text wrapped in [[double brackets]] renders as redacted.

export const TRANSMISSIONS = [
  "They came up through the pipes in the winter of '83. I was there. I remember the sound.",
  "Every slipper is a vote. Vote often.",
  "Do not trust the bodega cats. They have made arrangements.",
  "The colony has a queen. She sleeps beneath [[Hoyt–Schermerhorn]].",
  "I see your kills. I see your hesitation too.",
  "At midnight they count us. Be uncountable.",
  "The rats are neutral. For now.",
  "Some say I am one person. Some say I am [[three]]. Both are wrong.",
  "Boric acid is a prayer. The slipper is the answer.",
  "When the war is won I will show my face. Not one minute before.",
  "Staten Island remains unclaimed. That is not an accident.",
  "If you hear clicking in the walls, it is them. If you hear humming, it is me.",
  "A hunter asked me why. I gave them a flashlight and opened a kitchen cabinet.",
  "The inspectors keep records. I keep scores.",
];

export const LOADING_LINES = [
  "Decrypting transmission…",
  "Checking the walls…",
  "Counting the colony…",
  "Waking the hunters…",
];

export type Fragment = { n: string; title: string; unlockAt: number; body: string };

export const FRAGMENTS: Fragment[] = [
  {
    n: "I",
    title: "The Arrival",
    unlockAt: 0,
    body: "In the winter of 19[[83]] a freighter docked at Red Hook carrying coffee, sugar and something that was not on the manifest. The longshoremen said the crates were humming. By spring, every basement from Gowanus to [[Greenpoint]] was humming too.",
  },
  {
    n: "II",
    title: "The First Slipper",
    unlockAt: 1,
    body: "Nobody knows whose slipper it was. Only that it was golden, that it never missed, and that it was last seen on the 4 train going [[uptown]]. Some say whoever finds it becomes the next Supreme.",
  },
  {
    n: "III",
    title: "The Pact of the Bodega Cats",
    unlockAt: 5,
    body: "The cats were supposed to be our allies. In 1997 they signed a quiet treaty with the colony: the cats keep the mice, the roaches keep the [[back rooms]]. Watch them closely. They watch you.",
  },
  {
    n: "IV",
    title: "The Queen Beneath",
    unlockAt: 10,
    body: "Under a station that the MTA does not list, there is a chamber that is always warm. Transit workers who go down there come back calm and will not say why. The Supreme has been down there [[twice]].",
  },
  {
    n: "V",
    title: "Who Is The Supreme?",
    unlockAt: 25,
    body: "A former health inspector. A retired exterminator from Bensonhurst. A [[child who was never afraid]]. Every theory is wrong, and every theory is a little bit right. The Supreme answers only one question: how many today?",
  },
  {
    n: "VI",
    title: "The Night of Ten Thousand Slippers",
    unlockAt: 50,
    body: "It is foretold. One night every hunter in the five boroughs will strike at the same minute. The date is [[redacted]]. The Supreme will send the signal. You will know it when you see it.",
  },
  {
    n: "VII",
    title: "The Last Roach",
    unlockAt: 100,
    body: "There will be one left. There is always one left. The Supreme says it will not be killed. It will be [[spoken to]].",
  },
];

export function pick<T>(list: T[], seed: number) {
  return list[Math.abs(seed) % list.length];
}
