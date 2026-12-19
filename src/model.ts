export const rewards = {
  episode: 10,
  series: 50,
  achievement: 5,
  comment: 5,
  like: 2,
  daily: 3,
  cap: 100,
  base: 100,
  step: 50,
};
export function level(xp: number, c = rewards) {
  let n = 1,
    start = 0,
    next = c.base;
  while (xp >= next) {
    start = next;
    next += c.base + n * c.step;
    n++;
  }
  return { n, start, next };
}
export const titles = [
  ["Anime Enthusiast", 1],
  ["Episode Hunter", 2],
  ["Master of Seasons", 5],
  ["Eternal Otaku", 10],
  ["Legendary Watcher", 50],
] as const;
export const sections = [
  "About me",
  "Favorite anime",
  "Watchlist",
  "Achievements",
  "Guestbook",
];
export const colors = ["#9254ff", "#e14582", "#238eab", "#c37c2d"];
export const days = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
