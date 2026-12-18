// Open / Closed / All switch above the subtasks table.
// The filtering is done on the server (?subtasks=open|closed|all, default open), so closed subtasks are not
// loaded or rendered unless asked for. The buttons here are only links that reload the page with the chosen mode.
(function ($) {
  'use strict';

  $(function () {
    var $cfg = $('.ivc-filter-config');
    var $title = $('#issue_tree > p').first();
    if (!$cfg.length || !$title.length) { return; }

    var current = $cfg.attr('data-mode');
    var $group = $('<span class="ivc-filter" role="group">');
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
      var url = new URL(window.location.href);
      url.searchParams.set('subtasks', mode);
      url.hash = 'issue_tree';
      window.location.href = url.toString();
    });
    $title.append($group);
  });
})(jQuery);
