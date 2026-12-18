// Open / Closed / All switch above the subtasks table.
//  - small trees (data-client="true"): the page holds every subtask and rows are shown/hidden instantly in the browser
//  - big trees: the server only renders the chosen mode (?subtasks=open|closed|all); switching fetches that page in the
//    background and swaps just the table, so the page does not reload or jump
// Either way a row stays visible when one of its descendants matches, so the tree keeps its shape.
(function ($) {
  'use strict';

  var ROWS = '#issue_tree table.list.issues > tbody > tr.issue';
  var TABLE = '#issue_tree table.list.issues';

  function levelOf(tr) {
    var m = /\bidnt-(\d+)\b/.exec(tr.className);
    return m ? parseInt(m[1], 10) : 0;
  }

  $(function () {
    var $cfg = $('.ivc-filter-config');
    var $title = $('#issue_tree > p').first();
    if (!$cfg.length || !$title.length) { return; }

    var clientMode = $cfg.attr('data-client') === 'true';
    var current = $cfg.attr('data-mode');
    var busy = false;
    var $group = $('<span class="ivc-filter" role="group">');

    function markOn(mode) {
      current = mode;
      $group.find('button').removeClass('ivc-on').filter('[data-mode=' + mode + ']').addClass('ivc-on');
    }

    function setUrl(mode) {
      try {
        var url = new URL(window.location.href);
        url.searchParams.set('subtasks', mode);
        window.history.replaceState(null, '', url.toString());
      } catch (e) { /* old browser: keep the URL */ }
    }

    // ---- small trees: filter in the browser ----
    function applyClient(mode) {
      var rows = $(ROWS).get();
      var lvl = rows.map(levelOf);
      var closed = rows.map(function (tr) { return $(tr).hasClass('closed'); });
      var end = rows.map(function (_, i) {
        var e = i;
        for (var j = i + 1; j < rows.length && lvl[j] > lvl[i]; j++) { e = j; }
        return e;
      });
      for (var i = 0; i < rows.length; i++) {
        var show = mode === 'all';
        for (var j = i; !show && j <= end[i]; j++) { show = mode === 'closed' ? closed[j] : !closed[j]; }
        $(rows[i]).toggleClass('ivc-filtered', !show);
      }
      markOn(mode);
      setUrl(mode);
    }

    // ---- big trees: fetch the chosen mode and swap the table ----
    function fallback(mode) {
      var url = new URL(window.location.href);
      url.searchParams.set('subtasks', mode);
      window.location.href = url.toString();
    }

    function loadServer(mode) {
      if (busy) { return; }
      busy = true;
      var url = new URL(window.location.href);
      url.searchParams.set('subtasks', mode);
      url.hash = '';
      $group.addClass('ivc-busy');
      $(TABLE).first().addClass('ivc-loading');

      window.fetch(url.toString(), { credentials: 'same-origin' }).then(function (r) {
        if (!r.ok) { throw new Error(r.status); }
        return r.text();
      }).then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var $new = $(doc).find(TABLE).first();
        if (!$new.length) { throw new Error('no table'); }
        $(TABLE).first().replaceWith($new);
        markOn(mode);
        setUrl(mode);
        $(document).trigger('ivc:reload');
      }).catch(function () {
        fallback(mode);
      }).then(function () {
        busy = false;
        $group.removeClass('ivc-busy');
        $(TABLE).first().removeClass('ivc-loading');
      });
    }

    ['open', 'closed', 'all'].forEach(function (mode) {
      var count = parseInt($cfg.attr('data-count-' + mode), 10) || 0;
      $('<button type="button">').attr('data-mode', mode)
        .prop('disabled', mode !== 'all' && count === 0)
        .toggleClass('ivc-on', mode === current)
        .append($('<span class="ivc-filter-label">').text($cfg.attr('data-' + mode)))
        .append($('<span class="ivc-filter-count">').text(count))
        .appendTo($group);
    });
    $group.on('click', 'button:not(:disabled)', function () {
      var mode = $(this).attr('data-mode');
      if (mode === current) { return; }
      if (clientMode) { applyClient(mode); } else { loadServer(mode); }
    });
    $title.append($group);

    if (clientMode) { applyClient(current); }
  });
})(jQuery);
