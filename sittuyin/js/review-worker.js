/* Runs the review away from the screen, so the page stays smooth. */
importScripts('engine.js?v=131', 'ai.js?v=131', 'review.js?v=131');
self.onmessage = e => {
  const { id, game, turn, move } = e.data;
  const out = game ? SittuyinReview.review(game, { progress: p => self.postMessage({ id, p }) }) : SittuyinReview.judge(turn, move);
  self.postMessage({ id, out });
};
