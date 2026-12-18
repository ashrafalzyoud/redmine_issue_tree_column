class IssueViewColumnsController < ApplicationController
  include QueriesHelper
  include IssueViewColumnsHelper
  before_action :find_project_by_project_id
  before_action :authorize
  before_action :build_query_for_project, only: :index

  def index
    @query
  end

  def update
    columns = Array(params[:c]) - %w[tracker subject] # tracker and subject are always shown
    IssueViewColumns.transaction do
      IssueViewColumns.where(project_id: @project.id).delete_all
      columns.each_with_index do |ident, idx|
        IssueViewColumns.create!(project_id: @project.id, ident: ident, order: idx + 1)
      end
    end
    redirect_back fallback_location: settings_project_path(@project, tab: "issue_view_columns"),
                  notice: l(:label_issue_columns_created_sucessfully)
  end
end
