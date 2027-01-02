/* Runs the review away from the screen, so the page stays smooth. */
importScripts('engine.js?v=133', 'ai.js?v=133', 'review.js?v=133');
self.onmessage = e => {
  const { id, game, only, turn, move } = e.data;
  const out = game ? SittuyinReview.review(game, { only, progress: p => self.postMessage({ id, p }) }) : SittuyinReview.judge(turn, move);
  self.postMessage({ id, out });
};
