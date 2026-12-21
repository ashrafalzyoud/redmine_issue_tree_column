// Collapsible subtask tree. Works on any subtasks table (core or plugin) by reading the idnt-N row classes.
(function ($) {
  'use strict';

  var ROWS = '#issue_tree table.list.issues > tbody > tr.issue';
  var rows = [], lvl = [], end = [];

  function levelOf(tr) {
    var m = /\bidnt-(\d+)\b/.exec(tr.className);
    return m ? parseInt(m[1], 10) : 0;
  }
  function hasChild(i) { return end[i] > i; }
  function isHidden(i) { return $(rows[i]).hasClass('ivc-hidden'); }
  function setHidden(i, hidden) { $(rows[i]).toggleClass('ivc-hidden', hidden); }
  function setOpen(i, open) {
    if (hasChild(i)) { $(rows[i]).toggleClass('ivc-open', open).toggleClass('ivc-closed', !open); }
  }

  function collapse(i) {
    for (var j = i + 1; j <= end[i]; j++) { setHidden(j, true); setOpen(j, false); }
    setOpen(i, false);
  }
  function openOneLevel(i) {
    setOpen(i, true);
    for (var j = i + 1; j <= end[i]; j++) { if (lvl[j] === lvl[i] + 1) { setHidden(j, false); } }
  }
  function expandAllUnder(i) {
    for (var j = i + 1; j <= end[i]; j++) { setHidden(j, false); setOpen(j, true); }
    setOpen(i, true);
  }
  function toggle(i) {
    var anyVisibleChild = false;
    for (var j = i + 1; j <= end[i]; j++) { if (!isHidden(j)) { anyVisibleChild = true; break; } }
    if (anyVisibleChild) { collapse(i); } else { openOneLevel(i); }
  }
  function selected() {
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      if ($(rows[i]).find('td.checkbox input[type=checkbox]:checked').length) { out.push(i); }
    }
    return out;
  }

  var api = {
    expandAll: function () { for (var i = 0; i < rows.length; i++) { setHidden(i, false); setOpen(i, true); } },
    collapseAll: function () {
      for (var i = 0; i < rows.length; i++) { setHidden(i, lvl[i] > 0); setOpen(i, false); }
    },
    expandSelected: function () { $.each(selected(), function (_, i) { if (hasChild(i)) { expandAllUnder(i); } }); },
    collapseSelected: function () { $.each(selected(), function (_, i) { if (hasChild(i)) { collapse(i); } }); },
    // open every closed branch down to one level below the selected row
    expandNextLevel: function () {
      var sel = selected();
      if (sel.length !== 1 || !hasChild(sel[0])) { return; }
      for (var r = 0; r <= lvl[sel[0]]; r++) {
        for (var i = 0; i < rows.length; i++) {
          if (lvl[i] === r && hasChild(i) && !isHidden(i) && $(rows[i]).hasClass('ivc-closed')) { openOneLevel(i); }
        }
      }
    }
  };
  window.IssueViewColumnsAccordion = api;

  // (re)build the row bookkeeping for the current table and apply the initial open/closed state
  function build($control) {
    var $rows = $(ROWS);
    if (!$rows.length) { return; }
    // the page direction is not always marked with dir="rtl" / body.rtl (themes set CSS direction): ask the browser
    $('#issue_tree').toggleClass('ivc-rtl', window.getComputedStyle(document.body).direction === 'rtl');

    rows = $rows.get();
    lvl = rows.map(levelOf);
    end = rows.map(function (_, i) {
      var e = i;
      for (var j = i + 1; j < rows.length && lvl[j] > lvl[i]; j++) { e = j; }
      return e;
    });

    // arrow (or spacer so subjects stay aligned) in front of every subject
    rows.forEach(function (tr, i) {
      if ($(tr).find('td.subject > .ivc-arrow').length) { return; }
      var arrow = $('<span class="ivc-arrow"></span>').toggleClass('ivc-toggle', hasChild(i));
      $(tr).find('td.subject').first().prepend(arrow);
      if (hasChild(i)) { $(tr).addClass('ivc-haschild'); }
    });

    var expand = String($control.data('expand')) === 'true';
    if (expand) { api.expandAll(); } else { api.collapseAll(); }
  }

  $(function () {
    var $control = $('.ivc-accordion-control');
    if (!$control.length || !$(ROWS).length) { return; }

    build($control);

    $('#issue_tree').on('click', '.ivc-arrow.ivc-toggle', function () {
      var i = rows.indexOf($(this).closest('tr')[0]);
      if (i >= 0) { toggle(i); }
      return false;
    });

    // put the Expand/Collapse links next to the "Subtasks" title
    var $title = $('#issue_tree > p').first();
    $control.show().addClass('ivc-links');
    if ($title.length) { $title.append($control); } else { $('#issue_tree').prepend($control); }
    $control.on('click', '.ivc-expand-all', function () { api.expandAll(); return false; });
    $control.on('click', '.ivc-collapse-all', function () { api.collapseAll(); return false; });

    // context menu entries only make sense when a subtask row is selected
    $(document).ajaxComplete(function () {
      var inTree = selected().length > 0;
      $('#context-menu li.ivc-accordion-item').toggle(inTree);
    });

    // the subtasks table was replaced (Open / Closed / All switch)
    $(document).on('ivc:reload', function () { build($control); });
  });
})(jQuery);
