// Tidy parent chain at the top of an issue page: one aligned "path" card, one row per ancestor
// (tracker, #id chip, optional subject) joined by a coloured timeline. Level colours match the subtasks card:
// the top of the chain is slate, then blue, teal, amber, violet, rose; the viewed issue takes the next colour.
(function ($) {
  'use strict';
  var MAX_LEVEL = 5;

  function span(cls, text) { return $('<span/>').addClass(cls).text(text); }

  // "Project - Tracker #123: Subject"  (core adds the "Project - " prefix when the project differs)
  function rebuild($a, hideSubject) {
    var m = /^([\s\S]*?)\s*#(\d+)\s*:\s*([\s\S]*)$/.exec($a.text().trim());
    if (!m) { return null; }
    var head = m[1], project = '', tracker = head, cut = head.lastIndexOf(' - ');
    if (cut > -1) { project = head.slice(0, cut); tracker = head.slice(cut + 3); }
    $a.empty().addClass('ivc-anc-link');
    if (project) { $a.append(span('ivc-anc-project', project)); }
    if (tracker) { $a.append(span('ivc-anc-tr', tracker)); }
    $a.append(span('ivc-anc-id', '#' + m[2]));
    if (!hideSubject && m[3]) { $a.append(span('ivc-anc-sub', m[3])); }
    return m[3];
  }

  function run() {
    var $subject = $('div.issue div.subject').first();
    if (!$subject.length || $subject.data('ivcAncestors')) { return; }
    var $parents = $subject.find('p');
    var $title = $subject.find('h3').last();
    if (!$parents.length || !$title.length) { return; }
    $subject.data('ivcAncestors', true);

    var title = $title.text().trim();
    var same = $parents.toArray().every(function (p) {
      var m = /#\d+\s*:\s*([\s\S]*)$/.exec($(p).text().trim());
      return m && m[1].trim() === title;
    });

    $subject.addClass('ivc-chain');
    $parents.each(function (i) {
      var $p = $(this).addClass('ivc-anc ivc-lv-' + Math.min(i, MAX_LEVEL));
      $p.find('a').first().each(function () { rebuild($(this), same); });
    });
    $title.addClass('ivc-cur ivc-lv-' + Math.min($parents.length, MAX_LEVEL));
  }

  $(run);
})(jQuery);
