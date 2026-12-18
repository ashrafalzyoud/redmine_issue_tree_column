Redmine::Plugin.register :redmine_issue_tree_columns do
  name "Redmine Issue Tree Columns"
  author "Ashraf Alzyoud (merge); based on work by Kenan Dervišević and Ryuta Tobita"
  description "Per-project columns for subtasks and related issues on the issue page, plus collapsible subtask tree"
  version "2.0.0"
  url "https://github.com/ashrafalzyoud/redmine_issue_tree_column"

  project_module :issue_view_columns do
    permission :manage_issue_view_columns, { issue_view_columns: [:index, :update] }, { require: :member }
  end
  settings default: { "accordion_enabled" => "1", "subject_layout_enabled" => "1",
                         "item_label_enabled" => "1", "item_trackers" => "201-207,213-222", "item_fields" => "536,537,418", "header_fields" => "", "status_filter_enabled" => "1", "client_filter_limit" => "200", "summary_enabled" => "1", "hidden_fields" => "372",
                         "name_rules" => "شركة عطاءات={372}\nدفعة عطاءات=دفعة إلى {372}" }, partial: "settings/issue_view_columns_settings"
end

# Redmine (6+/7) already runs this file inside its own to_prepare block (and on every reload),
# so the patches are applied directly here. A nested to_prepare would never run.
# lib/ is autoloaded by Zeitwerk: every file there defines the constant its path says.
ProjectsController.send :helper, RedmineIssueViewColumns::ProjectHelperPatch
ProjectsController.send :helper, IssueViewColumnsHelper
IssuesController.send :helper, IssueViewColumnsIssuesHelper
# Redmine 5 has no configurable columns in core: use our own table renderer there.
unless IssuesHelper.method_defined?(:get_related_issues_columns_for_project)
  IssuesController.send :helper, IssueViewColumnsLegacyHelper
end

unless UserPreference.included_modules.include?(RedmineIssueViewColumns::UserPreferencePatch)
  UserPreference.prepend RedmineIssueViewColumns::UserPreferencePatch
end
RedmineIssueViewColumns::Hooks # load the view hooks
