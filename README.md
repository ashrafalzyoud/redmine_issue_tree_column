# Redmine Issue Tree Columns

Redmine plugin for the issue page. It combines two things:

1. **Per-project columns** for the *Subtasks* and *Related issues* tables (choose e.g. due date, priority, a custom field).
2. **Collapsible subtask tree** (expand / collapse each branch, "Expand all" / "Collapse all", context-menu entries).

## Features

* Columns are chosen per project (project settings → *Issue columns* tab, enable the project module *issue_view_columns*).
* Global default columns in the plugin settings, used by projects that do not enable the module.
* Subject and tracker are always shown and are not configurable.
* Tree: arrow in front of each subtask that has children; links *Expand all* / *Collapse all* next to the Subtasks title.
* Context menu on selected subtasks: expand this tree / collapse this tree / expand next level.
* My account → *Preferences*: expand the tree automatically when it has at most N subtasks (0 = collapsed). The tree can be switched off in the plugin settings.
* RTL friendly (Arabic).

## Compatibility

* Redmine 5.x: the plugin renders the subtask and relation tables itself.
* Redmine 7.x: core already has configurable related-issue columns (global); the plugin only supplies the *per-project* columns to core, so core rendering (icons, remove-subtask button, table headers option) is kept.

## Installation

```
cd redmine/plugins
git clone https://github.com/ashrafalzyoud/redmine_issue_tree_column.git redmine_issue_tree_columns
cd ..
bundle exec rake redmine:plugins:migrate RAILS_ENV=production NAME=redmine_issue_tree_columns
```
Restart Redmine.

### Upgrading from `redmine_issue_view_columns`

Remove the old plugin folder and install this one. The migration reuses the existing `issue_view_columns` table, so per-project columns are kept. The old *global* default columns (plugin settings) must be set again once.

## Credits

* Columns: [redmine_issue_view_columns](https://github.com/kenan3008/redmine_issue_view_columns) by Kenan Dervišević (GPL v2).
* Tree idea: [redmine_subtask_list_accordion](https://github.com/GEROMAX/redmine_subtask_list_accordion) by Ryuta Tobita (GPL v3). The tree here is a new client-side implementation.
