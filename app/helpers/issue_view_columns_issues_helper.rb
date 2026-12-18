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

  def ivc_parse_id_list(str)
    str.to_s.split(/[\s,;]+/).flat_map do |part|
      if part =~ /\A(\d+)-(\d+)\z/ then ($1.to_i..$2.to_i).to_a
      elsif part =~ /\A\d+\z/ then [part.to_i]
      else []
      end
    end.uniq
  end

  # custom field column names, in label order, e.g. ["cf_536", "cf_537", "cf_418"]
  def ivc_item_field_names
    ivc_parse_id_list(ivc_settings["item_fields"]).map { |id| "cf_#{id}" }
  end

  def ivc_item_tracker_names
    ids = ivc_parse_id_list(ivc_settings["item_trackers"])
    ids.empty? ? [] : Tracker.where(id: ids).pluck(:name)
  end

  # Query columns for the label fields (they are rendered by Redmine and hidden by JS when not chosen as columns)
  def ivc_item_label_columns(issue)
    return [] unless ivc_item_label_active?
    available = IssueQuery.new(project: issue.project).available_inline_columns
    ivc_item_field_names.filter_map { |name| available.find { |c| c.name.to_s == name } }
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
