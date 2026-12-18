// Puts the level summary card right under the subtasks table (inside #issue_tree, so replacing the table keeps it).
(function ($) {
  'use strict';
  $(function () {
    var $s = $('#ivc-summary');
    var $t = $('#issue_tree table.list.issues').first();
    if (!$s.length || !$t.length) { return; }
    $s.insertAfter($t).prop('hidden', false);
  });
})(jQuery);
