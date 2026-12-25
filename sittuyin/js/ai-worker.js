/* Runs the computer opponent off the main thread. */
importScripts('engine.js?v=100', 'ai.js?v=100');
self.onmessage = function (e) {
  const { id, board, side, level, history } = e.data;
  const pos = new Sittuyin.Position(board, side);
  const opts = Object.assign({}, SittuyinAI.LEVELS[level] || SittuyinAI.LEVELS.medium);
  const seen = {};
  (history || []).forEach(k => { seen[k] = 1; });
  opts.history = seen;
  const res = SittuyinAI.search(pos, opts);
  self.postMessage({ id, move: res.move, score: res.score, depth: res.depth });
};
