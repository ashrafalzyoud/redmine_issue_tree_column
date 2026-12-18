module RedmineIssueViewColumns
  class Hooks < Redmine::Hook::ViewListener
    render_on :view_issues_show_description_bottom, partial: "issues/issue_view_columns_accordion"
    render_on :view_my_account_preferences, partial: "my/issue_view_columns_preferences"

    def view_issues_context_menu_start(context = {})
      return "" unless context[:back].to_s =~ %r{issues/+\d}
      context[:controller].send(:render_to_string, partial: "context_menus/issue_view_columns_accordion_menu", locals: context)
    end
  end
end
