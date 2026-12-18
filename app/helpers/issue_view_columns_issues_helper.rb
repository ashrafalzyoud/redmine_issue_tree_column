# Included into IssuesController views AFTER core IssuesHelper, so `super` reaches the core method.
module IssueViewColumnsIssuesHelper
  # Redmine 7 core calls this to know which columns to show for subtasks / related issues.
  # We return the per-project columns; otherwise core's global setting (or Redmine 5 defaults).
  def get_related_issues_columns_for_project(issue)
    columns = ivc_configured_columns(issue)
    return columns if columns.any?
    defined?(super) ? super : ivc_default_columns(issue)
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
