class CreateIssueViewColumns < ActiveRecord::Migration[4.2]
  # The table may already exist when upgrading from redmine_issue_view_columns: keep its data.
  def up
    return if table_exists?(:issue_view_columns)
    create_table :issue_view_columns do |t|
      t.integer :project_id
      t.string :ident
      t.integer :order
    end
  end

  def down
    drop_table :issue_view_columns
  end
end
