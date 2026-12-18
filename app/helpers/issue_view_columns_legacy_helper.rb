# Only used on Redmine 5 (no configurable columns in core): renders the tables with our columns.
module IssueViewColumnsLegacyHelper
  def render_descendants_tree(issue)
    issue = ivc_scope_subtasks(issue)
    columns_list = ivc_legacy_columns(issue)
    return super if columns_list.empty?

    rows = []
    issue_list(issue.descendants.visible.preload(:status, :priority, :tracker, :assigned_to).sort_by(&:lft)) do |child, level|
      css = "issue issue-#{child.id} hascontextmenu #{child.css_classes}"
      css += " idnt idnt-#{level}" if level > 0
      cells = [
        content_tag("td", check_box_tag("ids[]", child.id, false, id: nil), class: "checkbox"),
        content_tag("td", link_to_issue(child, project: (issue.project_id != child.project_id)), class: "subject", style: "width: 30%"),
      ]
      columns_list.each { |column| cells << content_tag("td", column_content(column, child), class: column.css_classes.to_s) }
      cells << content_tag("td", link_to_context_menu, class: "buttons", style: "text-align:right")
      rows << content_tag("tr", safe_join(cells), class: css)
    end

    content_tag("table", ivc_table_head(columns_list) + content_tag("tbody", safe_join(rows)), class: "list issues odd-even")
  end

  def render_issue_relations(issue, relations)
    columns_list = ivc_legacy_columns(issue)
    return super if columns_list.empty?

    manage_relations = User.current.allowed_to?(:manage_issue_relations, issue.project)
    rows = relations.map do |relation|
      other_issue = relation.other_issue(issue)
      css = "issue hascontextmenu #{other_issue.css_classes}"
      link = manage_relations ? link_to(l(:label_relation_delete), relation_path(relation),
                                        remote: true, method: :delete,
                                        data: { confirm: l(:text_are_you_sure) },
                                        title: l(:label_relation_delete),
                                        class: "icon-only icon-link-break") : "".html_safe
      cells = [
        content_tag("td", check_box_tag("ids[]", other_issue.id, false, id: nil), class: "checkbox"),
        content_tag("td", relation.to_s(issue) { |other| link_to_issue(other, project: Setting.cross_project_issue_relations?) }.html_safe, class: "subject", style: "width: 30%"),
      ]
      columns_list.each { |column| cells << content_tag("td", column_content(column, other_issue), class: column.css_classes.to_s) }
      cells << content_tag("td", safe_join([link, link_to_context_menu]), class: "buttons", style: "text-align: right")
      content_tag("tr", safe_join(cells), id: "relation-#{relation.id}", class: css)
    end

    content_tag("table", ivc_table_head(columns_list) + content_tag("tbody", safe_join(rows)), class: "list issues odd-even")
  end

  private

  # chosen columns (+ hidden label columns); core look when nothing is configured and no label is needed
  def ivc_legacy_columns(issue)
    base = ivc_configured_columns(issue)
    extras = ivc_item_label_columns(issue).reject { |c| base.map { |b| b.name.to_s }.include?(c.name.to_s) }
    base = ivc_default_columns(issue) if base.empty? && extras.any?
    base + extras
  end

  def ivc_table_head(columns_list)
    ths = [content_tag("th", "", class: "checkbox"), content_tag("th", l(:field_subject), style: "text-align:left")]
    columns_list.each { |column| ths << content_tag("th", column.caption) }
    content_tag("thead", content_tag("tr", safe_join(ths)))
  end
end
