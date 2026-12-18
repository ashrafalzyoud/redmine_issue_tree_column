// Re-draws the subject cell of the subtasks table on one line:
//   [#id] subject  (tracker chip) (project chip)
// When every subtask has the same subject, the subject moves to the column header
//   "Subject (the common subject)"
// and each row shows: [#id] tracker name (project chip).
(function ($) {
  'use strict';

  // Redmine writes: "<project> - " + <a>Tracker #123</a> + ": subject"
  function parseCell($td) {
    var a = $td.find('a[href*="/issues/"]').first()[0];
    if (!a) { return null; }
    var m = /^(.*?)\s*#(\d+)\s*$/.exec($(a).text());
    if (!m) { return null; }
    var after = a.nextSibling, before = a.previousSibling;
    var subject = after && after.nodeType === 3 ? after.nodeValue.replace(/^\s*:\s*/, '').trim() : '';
    var project = before && before.nodeType === 3 ? before.nodeValue.replace(/\s*-\s*$/, '').trim() : '';
    return { href: a.getAttribute('href'), title: a.getAttribute('title'), tracker: m[1].trim(), id: m[2],
             subject: subject, project: project };
  }

  function chip(cls, text) { return $('<span>').addClass('ivc-chip ' + cls).attr('title', text).text(text); }

  $(function () {
    var $cfg = $('.ivc-subject-config');
    if (!$cfg.length) { return; }
    var $table = $('#issue_tree table.list.issues').first();
    var $tds = $table.find('> tbody > tr.issue > td.subject');
    if (!$tds.length) { return; }

    var cells = $tds.map(function () { return parseCell($(this)); }).get();
    if (cells.some(function (c) { return !c; })) { return; } // unknown markup: leave Redmine's own rendering

    var $headSubject = $table.find('> thead th').first();
    var sameSubject = cells.length > 1 && $headSubject.length &&
      cells.every(function (c) { return c.subject && c.subject === cells[0].subject; });
    var sameTracker = cells.every(function (c) { return c.tracker === cells[0].tracker; });

    $tds.each(function (i) {
      var c = cells[i], $td = $(this);
      var $arrow = $td.find('> .ivc-arrow').detach();
      var $wrap = $('<span class="ivc-subj">');
      $wrap.append($('<a class="ivc-id">').attr('href', c.href).attr('title', c.title || null).text('#' + c.id));
      if (sameSubject) {
        $wrap.append($('<span class="ivc-title">').text(c.tracker || ('#' + c.id)));
      } else {
        $wrap.append($('<span class="ivc-title">').text(c.subject || ''));
        if (c.tracker && !sameTracker) { $wrap.append(chip('ivc-chip-tracker', c.tracker)); }
        else if (c.tracker && sameTracker && cells.length === 1) { $wrap.append(chip('ivc-chip-tracker', c.tracker)); }
      }
      if (c.project) { $wrap.append(chip('ivc-chip-project', c.project)); }
      $td.empty().append($arrow).append($wrap);
    });

    if (sameSubject) {
      $table.addClass('ivc-common-subject');
      $headSubject.text($headSubject.text().trim() + ' (' + cells[0].subject + ')');
    }
    $table.addClass('ivc-subject-done');
  });
})(jQuery);
