// Re-draws the subject cell of the subtasks table on one line:
//   [#id] subject  (tracker chip) (project chip)
// Anything common to ALL rows moves to the column header instead of repeating in every row:
//   same subject -> "Subject (the common subject)", rows show [#id] tracker name
//   same project -> small second line in the header "Project: X", rows show no project chip
// Different values stay in each row (subject, tracker chip, project chip).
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

  function splitList(v) { return String(v || '').split(',').filter(Boolean); }

  // hide the helper columns (custom fields used only to build the item label)
  function hideColumns(names) {
    $('#issue_tree table.list.issues, #relations table.list.issues').each(function () {
      var $table = $(this);
      names.forEach(function (name) {
        var $td = $table.find('> tbody > tr > td.' + name).first();
        if (!$td.length) { return; }
        var tdIndex = $td.index();
        var offset = $table.find('> thead th').first().hasClass('checkbox') ? 0 : 1; // core header has no checkbox th
        $table.find('> tbody > tr').each(function () { $(this).children('td').eq(tdIndex).addClass('ivc-hide-col'); });
        $table.find('> thead tr').each(function () { $(this).children('th').eq(tdIndex - offset).addClass('ivc-hide-col'); });
      });
    });
  }

  $(function () {
    var $cfg = $('.ivc-subject-config');
    if (!$cfg.length) { return; }
    var itemTrackers = [];
    try { itemTrackers = JSON.parse($cfg.attr('data-item-trackers') || '[]'); } catch (e) { itemTrackers = []; }
    var itemFields = splitList($cfg.attr('data-item-fields'));
    hideColumns(splitList($cfg.attr('data-hide-cols')));
    var $table = $('#issue_tree table.list.issues').first();
    var $tds = $table.find('> tbody > tr.issue > td.subject');
    if (!$tds.length) { return; }

    var cells = $tds.map(function () { return parseCell($(this)); }).get();
    if (cells.some(function (c) { return !c; })) { return; } // unknown markup: leave Redmine's own rendering

    var $headSubject = $table.find('> thead th').first();
    var sameSubject = cells.length > 1 && $headSubject.length &&
      cells.every(function (c) { return c.subject && c.subject === cells[0].subject; });
    var sameProject = cells.length > 1 && $headSubject.length &&
      cells.every(function (c) { return c.project && c.project === cells[0].project; });
    var sameTracker = cells.every(function (c) { return c.tracker === cells[0].tracker; });

    // "tracker (general/sub/commitment)" for item-level rows
    function itemLabel(c, $td) {
      if (!c.tracker || itemTrackers.indexOf(c.tracker) < 0) { return c.tracker; }
      var $tr = $td.closest('tr');
      var vals = itemFields.map(function (f) { return $tr.children('td.' + f).text().trim(); }).filter(Boolean);
      // each number is a bidi-isolate so the first one (general item no.) sits first in reading direction
      // (rightmost in RTL / Arabic, leftmost in LTR) instead of being merged into one left-to-right number run
      var iso = vals.map(function (v) { return '\u2068' + v + '\u2069'; });
      return iso.length ? c.tracker + ' (' + iso.join(' / ') + ')' : c.tracker;
    }

    $tds.each(function (i) {
      var c = cells[i], $td = $(this);
      var label = itemLabel(c, $td);
      var $arrow = $td.find('> .ivc-arrow').detach();
      var $wrap = $('<span class="ivc-subj">');
      $wrap.append($('<a class="ivc-id">').attr('href', c.href).attr('title', c.title || null).text('#' + c.id));
      if (sameSubject) {
        $wrap.append($('<span class="ivc-title">').text(label || ('#' + c.id)));
      } else {
        $wrap.append($('<span class="ivc-title">').text(c.subject || ''));
        if (label && (!sameTracker || label !== c.tracker || cells.length === 1)) { $wrap.append(chip('ivc-chip-tracker', label)); }
      }
      if (c.project && !sameProject) { $wrap.append(chip('ivc-chip-project', c.project)); }
      $td.empty().append($arrow).append($wrap);
    });

    if (sameSubject || sameProject) {
      var label = $headSubject.text().trim();
      $headSubject.empty().append(document.createTextNode(sameSubject ? label + ' (' + cells[0].subject + ')' : label));
      if (sameProject) {
        var projectLabel = $cfg.attr('data-project-label') || '';
        $headSubject.append($('<span class="ivc-head-sub">').text((projectLabel ? projectLabel + ': ' : '') + cells[0].project));
      }
      $table.addClass('ivc-common-head');
    }
    $table.addClass('ivc-subject-done');
  });
})(jQuery);
