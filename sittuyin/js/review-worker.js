/* Runs the review away from the screen, so the page stays smooth. */
importScripts('engine.js?v=132', 'ai.js?v=132', 'review.js?v=132');
self.onmessage = e => {
  const { id, game, only, turn, move } = e.data;
  const out = game ? SittuyinReview.review(game, { only, progress: p => self.postMessage({ id, p }) }) : SittuyinReview.judge(turn, move);
  self.postMessage({ id, out });
};
