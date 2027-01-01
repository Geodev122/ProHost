/* Is a picture of a paper clear enough to read? Worked out on the phone itself: no service, no cost, and the picture goes nowhere for it.
   It looks at clarity only. It doesn't read the paper, and says nothing about whether the paper is real or whose it is.
   How: a letter's edge that goes from dark to light within a point or two is sharp; the more points it takes, the softer the picture. Edges
   across and down are measured apart, so a hand that moved one way is caught too. ("docs/SALES_API.md", "Identity pictures".) */
(function (root, make) { if (typeof module === "object" && module.exports) module.exports = make(); else root.IdCheck = make(); })(this, function () {
  "use strict";
  /** The longest side a picture is measured at, so that the same paper gives the same answer from any camera. */
  var SIDE = 1000;
  var LIMITS = { sharp: .25, dark: 62, edges: 6, glare: .012, white: .3 };

  function at(sorted, q) { return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] : 0; }
  function level(hist, n, q) { var t = 0; for (var i = 0; i < 256; i++) { t += hist[i]; if (t >= q * n) return i; } return 255; }

  /* g: one brightness (0 to 255) a point, row by row. */
  function measure(g, W, H) {
    var x, y, i, n = W * H, hist = new Uint32Array(256), s = new Float32Array(n);
    for (i = 0; i < n; i++) hist[g[i]]++;
    // A camera's grain in poor light looks like fine edges: a 3 x 3 average first.
    for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) { i = y * W + x; s[i] = (g[i - W - 1] + g[i - W] + g[i - W + 1] + g[i - 1] + g[i] + g[i + 1] + g[i + W - 1] + g[i + W] + g[i + W + 1]) / 9; }
    var lo = level(hist, n, .02), hi = level(hist, n, .95), least = Math.max(14, (level(hist, n, .98) - lo) * .28);
    // The middle of the picture, where the paper is, in 5 x 5 parts; in each, how sharp its edges are, across and down.
    var N = 5, mx = Math.round(W * .1), my = Math.round(H * .1), pw = (W - 2 * mx) / N, ph = (H - 2 * my) / N, parts = [], R = 7;
    for (i = 0; i < N * N; i++) parts.push([[], []]);
    function edges(dir, step, len) {
      for (y = my; y < H - my; y += dir ? 1 : 2) for (x = mx; x < W - mx; x += dir ? 2 : 1) {
        var pos = dir ? y : x;
        if (pos < R + 1 || pos > len - R - 2) continue;
        i = y * W + x;
        var d = Math.abs(s[i + step] - s[i - step]) / 2;
        if (d < 2 || d < Math.abs(s[i + 2 * step] - s[i]) / 2 || d <= Math.abs(s[i] - s[i - 2 * step]) / 2) continue; // the steepest point of the edge only
        var a = 255, b = 0;
        for (var k = -R; k <= R; k++) { var v = s[i + k * step]; if (v < a) a = v; if (v > b) b = v; }
        if (b - a >= least) parts[Math.min(N - 1, Math.floor((y - my) / ph)) * N + Math.min(N - 1, Math.floor((x - mx) / pw))][dir].push(d / (b - a));
      }
    }
    edges(0, 1, W); edges(1, W, H);
    var scores = [];
    parts.forEach(function (p) {
      if (p[0].length < 25 || p[1].length < 25) return;
      scores.push(Math.min.apply(0, p.map(function (v) { return at(v.sort(function (a, b) { return a - b; }), .8); })));
    });
    scores.sort(function (a, b) { return a - b; });
    // A lamp's reflection: a solid white patch among parts that are not white. A scanned page is white nearly everywhere, and is fine.
    var B = Math.max(8, Math.round(Math.max(W, H) / 62)), cols = Math.floor(W / B), rows = Math.floor(H / B), white = new Uint8Array(cols * rows), all = 0;
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) { var full = 1; for (y = r * B; full && y < (r + 1) * B; y += 2) for (x = c * B; x < (c + 1) * B; x += 2) if (g[y * W + x] < 251) { full = 0; break; } white[r * cols + c] = full; all += full; }
    var patch = 0, seen = new Uint8Array(cols * rows);
    for (i = 0; i < white.length; i++) {
      if (!white[i] || seen[i]) continue;
      var stack = [i], size = 0, edge = false; seen[i] = 1;
      while (stack.length) { var j = stack.pop(), cx = j % cols, cy = (j - cx) / cols; size++; if (!cx || !cy || cx === cols - 1 || cy === rows - 1) edge = true;
        [[cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1]].forEach(function (q) { var o = q[1] * cols + q[0]; if (q[0] >= 0 && q[1] >= 0 && q[0] < cols && q[1] < rows && white[o] && !seen[o]) { seen[o] = 1; stack.push(o); } }); }
      if (!edge && size > patch) patch = size;
    }
    return { light: hi, parts: scores.length, sharp: at(scores, .4), glare: patch / white.length, white: all / white.length };
  }
  /* "" when it's fine; otherwise "dark", "empty" (no writing to be seen), "blurred" or "glare".
     A picture soft in one corner only can pass: whoever reviews it still looks. */
  function why(m) {
    if (m.light < LIMITS.dark) return "dark";
    if (m.parts < LIMITS.edges) return "empty";
    if (m.sharp < LIMITS.sharp) return "blurred";
    if (m.glare > LIMITS.glare && m.white < LIMITS.white) return "glare";
    return "";
  }
  /* From a canvas: made small, turned to one brightness a point, measured. */
  function canvas(from) {
    var k = Math.min(1, SIDE / Math.max(from.width, from.height)), c = document.createElement("canvas"), cur = from;
    // By halves, so that a big picture isn't made jagged on the way down (which would pass for sharp).
    while (cur.width * .5 > from.width * k) { var half = document.createElement("canvas"); half.width = cur.width >> 1; half.height = cur.height >> 1; half.getContext("2d").drawImage(cur, 0, 0, half.width, half.height); cur = half; }
    c.width = Math.round(from.width * k); c.height = Math.round(from.height * k);
    var x = c.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high"; x.drawImage(cur, 0, 0, c.width, c.height);
    var d = x.getImageData(0, 0, c.width, c.height).data, g = new Uint8Array(c.width * c.height);
    for (var i = 0; i < g.length; i++) g[i] = (d[4 * i] * 77 + d[4 * i + 1] * 150 + d[4 * i + 2] * 29) >> 8;
    return measure(g, c.width, c.height);
  }
  return { SIDE: SIDE, LIMITS: LIMITS, measure: measure, why: why, canvas: canvas };
});
