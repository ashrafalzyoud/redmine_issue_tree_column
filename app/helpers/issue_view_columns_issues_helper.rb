# Included into IssuesController views AFTER core IssuesHelper, so `super` reaches the core method.
module IssueViewColumnsIssuesHelper
  # Redmine 7 core calls this to know which columns to show for subtasks / related issues.
  # We return the per-project columns; otherwise core's global setting (or Redmine 5 defaults).
  def get_related_issues_columns_for_project(issue)
    columns = ivc_configured_columns(issue)
    columns = (defined?(super) ? super : ivc_default_columns(issue)) if columns.empty?
    names = columns.map { |c| c.name.to_s }
    columns + ivc_item_label_columns(issue).reject { |c| names.include?(c.name.to_s) }
  end

  # Columns chosen in plugin settings (project tab, or global default when the module is off). [] if none.
  def ivc_configured_columns(issue)
    available = IssueQuery.new(project: issue.project).available_inline_columns
    idents =
      if issue.project.module_enabled?(:issue_view_columns)
        IssueViewColumns.where(project_id: issue.project_id).to_a.sort_by(&:order).map(&:ident)
      else
        []
      end
    idents = Array(ivc_settings["issue_view_default_columns"]) if idents.empty?
    (idents - %w[tracker subject]).filter_map { |name| available.find { |c| c.name.to_s == name } }
  end

  def ivc_default_columns(issue)
    available = IssueQuery.new(project: issue.project).available_inline_columns
    %w[status assigned_to done_ratio].filter_map { |name| available.find { |c| c.name.to_s == name } }
  end

  # ---- item label:  "<tracker name> (general/sub/commitment)"  for item-level trackers ----
  def ivc_item_label_active?
    ivc_subject_layout_enabled? && ivc_settings["item_label_enabled"] != "0"
  end

  # Redmine returns ONLY the saved hash once the settings were saved, so new keys need their own defaults
  IVC_SETTING_DEFAULTS = { "item_trackers" => "201-207,213-222", "item_fields" => "536,537,418", "header_fields" => "", "client_filter_limit" => "200" }.freeze

  def ivc_setting(key)
    ivc_settings.key?(key) ? ivc_settings[key] : IVC_SETTING_DEFAULTS[key]
  end

  def ivc_parse_id_list(str)
    str.to_s.split(/[\s,;]+/).flat_map do |part|
      if part =~ /\A(\d+)-(\d+)\z/ then ($1.to_i..$2.to_i).to_a
      elsif part =~ /\A\d+\z/ then [part.to_i]
      else []
      end
    end.uniq
  end

  def ivc_item_field_ids
    ivc_parse_id_list(ivc_setting("item_fields"))
  end

  # custom field columns that move to the table header when equal in every row (e.g. ["cf_11", "cf_12"])
  def ivc_header_field_names
    ivc_parse_id_list(ivc_setting("header_fields")).map { |id| "cf_#{id}" }
  end

  # custom field column names, in label order, e.g. ["cf_536", "cf_537", "cf_418"]
  def ivc_item_field_names
    ivc_item_field_ids.map { |id| "cf_#{id}" }
  end

  def ivc_item_tracker_names
    ids = ivc_parse_id_list(ivc_setting("item_trackers"))
    ids.empty? ? [] : Tracker.where(id: ids).pluck(:name)
  end

  # Columns for the label fields. Built straight from the custom fields (not from the parent issue's
  # project query) because the fields usually live in the items' project, not in the parent's project.
  # Rendered by Redmine and hidden by JS when the user did not choose them as visible columns.
  def ivc_item_label_columns(issue)
    return [] unless ivc_item_label_active?
    ids = ivc_item_field_ids
    return [] if ids.empty?
    fields = IssueCustomField.visible.where(id: ids).index_by(&:id)
    ids.filter_map { |id| fields[id] && QueryCustomFieldColumn.new(fields[id]) }
  end

  # label columns that the user did NOT pick as visible columns: these are hidden in the table
  def ivc_item_hidden_column_names(issue)
    chosen = ivc_configured_columns(issue).map { |c| c.name.to_s }
    chosen = (Setting.respond_to?(:related_issues_default_columns) ? Setting.related_issues_default_columns : %w[status assigned_to done_ratio]) if chosen.empty?
    ivc_item_label_columns(issue).map { |c| c.name.to_s } - chosen
  end

  def ivc_settings
    s = Setting.plugin_redmine_issue_tree_columns
    s.is_a?(Hash) ? s : {}
  end

  def ivc_subject_layout_enabled?
    ivc_settings["subject_layout_enabled"] != "0"
  end

  def ivc_status_filter_enabled?
    ivc_settings["status_filter_enabled"] != "0"
  end

  # ---- Open / Closed / All, done in SQL so closed subtasks are not even loaded or rendered ----
  IVC_SUBTASK_MODES = %w[open closed all].freeze

  # Redmine 7 core: render the subtasks of the (scoped) issue.
  def render_descendants_tree(issue)
    super(ivc_scope_subtasks(issue))
  end

  # { open: n, closed: n, all: n } for the subtasks the user may see (one grouped query)
  def ivc_subtask_counts(issue)
    @ivc_subtask_counts ||= begin
      # reorder(nil): descendants is ordered by lft, which MySQL (only_full_group_by) rejects together with GROUP BY
      grouped = issue.descendants.visible.reorder(nil).joins(:status).group("#{IssueStatus.table_name}.is_closed").count
      grouped = grouped.transform_keys { |k| ActiveModel::Type::Boolean.new.cast(k) }
      open = grouped[false].to_i
      closed = grouped[true].to_i
      { open: open, closed: closed, all: open + closed }
    end
  end

  # mode from ?subtasks=open|closed|all; default is open (all when nothing is open)
  def ivc_subtasks_mode(issue)
    mode = params[:subtasks].to_s
    return mode if IVC_SUBTASK_MODES.include?(mode)
    ivc_subtask_counts(issue)[:open] > 0 ? "open" : "all"
  end

  # small trees: the page holds every subtask and the browser switches Open / Closed / All instantly.
  # big trees: the server renders only the chosen mode (see ivc_scope_subtasks).
  def ivc_client_filter?(issue)
    ivc_subtask_counts(issue)[:all] <= ivc_setting("client_filter_limit").to_i
  end

  def ivc_scope_subtasks(issue)
    return issue if issue.is_a?(RedmineIssueViewColumns::ScopedIssue)
    return issue if !ivc_status_filter_enabled? || issue.leaf?
    return issue if ivc_client_filter?(issue)
    mode = ivc_subtasks_mode(issue)
    return issue if mode == "all"

    RedmineIssueViewColumns::ScopedIssue.new(issue, ivc_filtered_descendants(issue, mode))
  end

  # Descendants whose status matches the mode, plus their ancestors (so a closed parent of an open child stays
  # visible and the tree keeps its shape). Uses the nested-set columns: only 4 small columns of all rows are read.
  def ivc_filtered_descendants(issue, mode)
    want_closed = (mode == "closed")
    rows = issue.descendants.visible.joins(:status).pluck(:id, :lft, :rgt, "#{IssueStatus.table_name}.is_closed")
    rows.each { |r| r[3] = ActiveModel::Type::Boolean.new.cast(r[3]) }
    matching_lfts = rows.select { |r| r[3] == want_closed }.map { |r| r[1] }.sort
    ids = rows.select do |id, lft, rgt, _|
      i = matching_lfts.bsearch_index { |x| x >= lft } # first matching row at or after this row
      i && matching_lfts[i] <= rgt
    end.map(&:first)
    issue.descendants.where(id: ids)
  end

  def ivc_accordion_enabled?
    ivc_settings["accordion_enabled"] != "0"
  end

  # Accordion is only useful when there are grandchildren
  def ivc_accordion_active?(issue)
    ivc_accordion_enabled? && issue.descendants.visible.where.not(parent_id: issue.id).exists?
  end

  def ivc_expand_at_first?(issue)
    issue.descendants.visible.count <= User.current.pref.subtasks_default_expand_limit_upper
  end
end
