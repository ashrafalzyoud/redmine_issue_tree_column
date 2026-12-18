// Open / Closed / All switch for the subtasks table (client side).
// Shows only open subtasks by default (all of them when none is open). A row also stays visible when one of
// its descendants matches, so an open grandchild never loses its closed parent.
(function ($) {
  'use strict';

  var ROWS = '#issue_tree table.list.issues > tbody > tr.issue';

  function levelOf(tr) {
    var m = /\bidnt-(\d+)\b/.exec(tr.className);
    return m ? parseInt(m[1], 10) : 0;
  }

  $(function () {
    var $cfg = $('.ivc-filter-config');
    var $title = $('#issue_tree > p').first();
    var rows = $(ROWS).get();
    if (!$cfg.length || !$title.length || !rows.length) { return; }

    var lvl = rows.map(levelOf);
    var closed = rows.map(function (tr) { return $(tr).hasClass('closed'); });
    var end = rows.map(function (_, i) {
      var e = i;
      for (var j = i + 1; j < rows.length && lvl[j] > lvl[i]; j++) { e = j; }
      return e;
    });
    var counts = { open: 0, closed: 0, all: rows.length };
    closed.forEach(function (c) { if (c) { counts.closed++; } else { counts.open++; } });

    function apply(mode) {
      for (var i = 0; i < rows.length; i++) {
        var show = mode === 'all';
        for (var j = i; !show && j <= end[i]; j++) {
          show = mode === 'closed' ? closed[j] : !closed[j];
        }
        $(rows[i]).toggleClass('ivc-filtered', !show);
      }
      $group.find('button').removeClass('ivc-on').filter('[data-mode=' + mode + ']').addClass('ivc-on');
    }

    var $group = $('<span class="ivc-filter" role="group">');
    ['open', 'closed', 'all'].forEach(function (mode) {
      $('<button type="button">').attr('data-mode', mode).prop('disabled', mode !== 'all' && counts[mode] === 0)
        .append($('<span class="ivc-filter-label">').text($cfg.attr('data-' + mode)))
        .append($('<span class="ivc-filter-count">').text(counts[mode]))
        .appendTo($group);
    });
    $group.on('click', 'button:not(:disabled)', function () { apply($(this).attr('data-mode')); });
    $title.append($group);

    apply(counts.open > 0 ? 'open' : 'all');
  });
})(jQuery);
