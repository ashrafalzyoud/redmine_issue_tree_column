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

  // custom-field columns that are EMPTY in every row (field not available on these trackers, or added by mistake)
  function hideEmptyColumns($table) {
    var $rows = $table.find('> tbody > tr.issue');
    if (!$rows.length) { return; }
    var offset = $table.find('> thead th').first().hasClass('checkbox') ? 0 : 1;
    $rows.first().children('td').each(function () {
      if (!/(?:^|\s)cf_\d+(?:\s|$)/.test(this.className) || $(this).hasClass('ivc-hide-col')) { return; }
      var idx = $(this).index();
      var empty = $rows.toArray().every(function (r) { return !$(r).children('td').eq(idx).text().trim(); });
      if (!empty) { return; }
      $rows.each(function () { $(this).children('td').eq(idx).addClass('ivc-hide-col'); });
      $table.find('> thead tr').first().children('th').eq(idx - offset).addClass('ivc-hide-col');
    });
  }

  // ONLY the custom-field columns chosen in the settings (data-header-fields) move to the header, and only when
  // all their non-empty values are the SAME (rows where the field is empty are ignored) ("Name: value")
  function extractCommonColumns($table, allowed) {
    var common = [];
    var $rows = $table.find('> tbody > tr.issue');
    if ($rows.length < 2) { return common; }
    var offset = $table.find('> thead th').first().hasClass('checkbox') ? 0 : 1;
    $rows.first().children('td').each(function () {
      var m = /(?:^|\s)cf_\d+(?:\s|$)/.exec(this.className);
      if (!m || $(this).hasClass('ivc-hide-col') || allowed.indexOf(m[0].trim()) < 0) { return; }
      var idx = $(this).index(), cls = m[0].trim();
      var vals = $rows.map(function () { return $(this).children('td').eq(idx).text().replace(/\s+/g, ' ').trim(); }).get();
      // empty cells are ignored (the field may exist only on some trackers); the rest must all be equal
      var filled = vals.filter(function (v) { return v; });
      if (!filled.length || !filled.every(function (v) { return v === filled[0]; })) { return; }
      var $th = $table.find('> thead tr').first().children('th').eq(idx - offset);
      if (!$th.length) { return; }
      common.push({ name: $th.text().trim(), value: filled[0] });
      $rows.each(function () { $(this).children('td').eq(idx).addClass('ivc-hide-col'); });
      $th.addClass('ivc-hide-col');
    });
    return common;
  }

  // status text -> pill: green with a check mark for closed issues, amber with a dot for open ones
  function statusPills() {
    $('#issue_tree table.list.issues, #relations table.list.issues').find('> tbody > tr.issue > td.status').each(function () {
      var $td = $(this), text = $td.text().trim();
      if (!text || $td.find('.ivc-pill').length) { return; }
      var closed = $td.closest('tr').hasClass('closed');
      $td.empty().append($('<span class="ivc-pill">').addClass(closed ? 'ivc-pill-closed' : 'ivc-pill-open')
        .text((closed ? '\u2713 ' : '\u25CF ') + text).attr('title', text));
    });
  }

  function run() {
    var $cfg = $('.ivc-subject-config');
    if (!$cfg.length) { return; }
    statusPills();
    var itemTrackers = [];
    try { itemTrackers = JSON.parse($cfg.attr('data-item-trackers') || '[]'); } catch (e) { itemTrackers = []; }
    var itemFields = splitList($cfg.attr('data-item-fields'));
    var nameRules = {};
    try { JSON.parse($cfg.attr('data-name-rules') || '[]').forEach(function (r) { nameRules[r.tracker] = r.template; }); } catch (e) { nameRules = {}; }
    hideColumns(splitList($cfg.attr('data-hide-cols')));
    var $table = $('#issue_tree table.list.issues').first();
    var $tds = $table.find('> tbody > tr.issue > td.subject');
    if (!$tds.length) { return; }
    hideEmptyColumns($table);
    var commons = extractCommonColumns($table, splitList($cfg.attr('data-header-fields')));

    var cells = $tds.map(function () { return parseCell($(this)); }).get();
    if (cells.some(function (c) { return !c; })) { return; } // unknown markup: leave Redmine's own rendering

    // Redmine omits the project name when the row is in the parent's project: fill it in so it is always known
    var parentProject = $cfg.attr('data-parent-project') || '';
    if (parentProject) { cells.forEach(function (c) { if (!c.project) { c.project = parentProject; } }); }
    var $headSubject = $table.find('> thead th').not('.checkbox').first(); // Redmine 5 (legacy table) has an extra empty checkbox th first
    var sameSubject = cells.length > 1 && $headSubject.length &&
      cells.every(function (c) { return c.subject && c.subject === cells[0].subject; });
    var sameProject = cells.length > 1 && $headSubject.length &&
      cells.every(function (c) { return c.project && c.project === cells[0].project; });
    var sameTracker = cells.every(function (c) { return c.tracker === cells[0].tracker; });

    // "tracker (general/sub/commitment)" for item-level rows
    function itemLabel(c, $td) {
      // "tracker = {field}" rules: name the row after custom field values (e.g. the company), else keep the tracker name
      var template = c.tracker && nameRules[c.tracker];
      if (template) {
        var complete = true, $row = $td.closest('tr');
        var text = template.replace(/\{(\d+)\}/g, function (m, id) {
          var v = $row.children('td.cf_' + id).text().replace(/\s+/g, ' ').trim();
          if (!v) { complete = false; }
          return v;
        });
        if (complete) { return text; }
      }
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

    // same tracker in every row and the subject stays in the rows: show the tracker once in the header
    var trackerInHead = !sameSubject && cells.length > 1 && sameTracker && cells[0].tracker &&
      itemTrackers.indexOf(cells[0].tracker) < 0;
    if (trackerInHead) { commons.unshift({ name: $cfg.attr('data-tracker-label') || 'Tracker', value: cells[0].tracker }); }

    if (sameSubject || sameProject || commons.length) {
      var label = $headSubject.text().trim();
      $headSubject.empty().append(document.createTextNode(sameSubject ? label + ' (' + cells[0].subject + ')' : label));
      if (sameProject) {
        var projectLabel = $cfg.attr('data-project-label') || '';
        $headSubject.append($('<span class="ivc-head-sub">').text((projectLabel ? projectLabel + ': ' : '') + cells[0].project));
      }
      if (commons.length) {
        $headSubject.append($('<span class="ivc-head-sub">').text(commons.map(function (c) { return c.name + ': ' + c.value; }).join('  ·  ')));
      }
      $table.addClass('ivc-common-head');
    }
    $table.addClass('ivc-subject-done');
  }

  $(run);
  // the subtasks table was replaced (Open / Closed / All switch): process the new one
  $(document).on('ivc:reload', run);
})(jQuery);
