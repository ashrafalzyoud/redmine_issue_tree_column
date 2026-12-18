// Tidy parent chain at the top of an issue page: one aligned "path" card, one row per ancestor with the
// tracker name and the #id each in their own chip, joined by a coloured timeline. Level colours match the
// subtasks card: the top of the chain is slate, then blue, teal, amber, violet, rose; the viewed issue takes the next one.
// Redmine markup:  <p>Project - <a>Tracker #123</a>: Subject</p>  (nested one <div> per level, ending in <h3>subject</h3>)
(function () {
  'use strict';
  var MAX_LEVEL = 5;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    e.className = cls;
    if (text) { e.textContent = text; }
    return e;
  }

  // id first, then the tracker name: each in its own chip
  function chipsFor(tracker, id) {
    var frag = document.createDocumentFragment();
    if (id) { frag.appendChild(el('span', 'ivc-anc-id', '#' + id)); }
    if (tracker) { frag.appendChild(el('span', 'ivc-anc-tr', tracker)); }
    return frag;
  }

  function parseAnchor(a) {
    var m = /^([\s\S]*?)\s*#(\d+)\s*$/.exec(a.textContent.trim());
    return m ? { tracker: m[1].trim(), id: m[2] } : null;
  }

  // text of the sibling text nodes before / after the link
  function siblingsText(a, dir) {
    var out = '', n = dir < 0 ? a.previousSibling : a.nextSibling;
    while (n) {
      if (n.nodeType === 3) { out = dir < 0 ? n.nodeValue + out : out + n.nodeValue; }
      n = dir < 0 ? n.previousSibling : n.nextSibling;
    }
    return out;
  }

  function clearSiblingText(a) {
    ['previousSibling', 'nextSibling'].forEach(function (dir) {
      var n = a[dir];
      while (n) { var next = n[dir]; if (n.nodeType === 3) { n.parentNode.removeChild(n); } n = next; }
    });
  }

  function run() {
    var subject = document.querySelector('div.issue div.subject');
    if (!subject || subject.getAttribute('data-ivc-ancestors')) { return; }
    var parents = Array.prototype.slice.call(subject.querySelectorAll('p'));
    var title = subject.querySelector('h3');
    if (!parents.length || !title) { return; }
    subject.setAttribute('data-ivc-ancestors', '1');

    var titleText = title.textContent.trim();
    var rows = parents.map(function (p) {
      var a = p.querySelector('a');
      var info = a && parseAnchor(a);
      if (!info) { return null; }
      var before = siblingsText(a, -1).replace(/\s*-\s*$/, '').trim();
      var after = siblingsText(a, 1).replace(/^\s*:\s*/, '').trim();
      return { p: p, a: a, tracker: info.tracker, id: info.id, project: before, subject: after };
    });
    // the subject is written once: an ancestor repeats it only when it differs from the title and from the row above
    var lastShown = titleText;

    subject.classList.add('ivc-chain');
    parents.forEach(function (p, i) {
      p.classList.add('ivc-anc', 'ivc-lv-' + Math.min(i, MAX_LEVEL));
      var r = rows[i];
      if (!r) { return; }
      clearSiblingText(r.a);
      r.a.textContent = '';
      r.a.classList.add('ivc-anc-link');
      r.a.appendChild(chipsFor(r.tracker, r.id));
      var done = r.a.classList.contains('closed');
      if (done) { var tick = el('span', 'ivc-anc-done', '\u2713'); tick.title = r.a.getAttribute('title') || ''; p.appendChild(tick); }
      if (r.project) { p.appendChild(el('span', 'ivc-anc-project', r.project)); }
      if (r.subject && r.subject !== titleText && r.subject !== lastShown) {
        p.appendChild(el('span', 'ivc-anc-sub', r.subject));
        lastShown = r.subject;
      }
    });

    // the viewed issue: same chips (taken from the sticky header "Tracker #id:") + the subject as title
    var lvl = Math.min(parents.length, MAX_LEVEL);
    title.classList.add('ivc-cur', 'ivc-lv-' + lvl);
    var row = title.parentNode;
    row.classList.add('ivc-cur-row', 'ivc-lv-' + lvl);
    var heading = document.querySelector('#sticky-issue-header .issue-heading');
    var m = heading && /^([\s\S]*?)\s*#(\d+)\s*:?\s*$/.exec(heading.textContent.trim());
    if (m) {
      var chips = el('span', 'ivc-cur-chips');
      chips.appendChild(chipsFor(m[1].trim(), m[2]));
      row.insertBefore(chips, title);
    }
  }

  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', run); } else { run(); }
})();
