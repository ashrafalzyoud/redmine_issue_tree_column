# Zeitwerk: this file must define RedmineIssueViewColumns::LegacySettings
module RedmineIssueViewColumns
  # The default columns (global setting) used to be saved by the old plugin "redmine_issue_view_columns" under
  # its own plugin id. They are still read from there until they are saved again under the new plugin id.
  # (The per-project columns need nothing: they stay in the same table, issue_view_columns.)
  module LegacySettings
    LEGACY_SETTING_NAME = "plugin_redmine_issue_view_columns".freeze
    KEY = "issue_view_default_columns".freeze

    def self.default_columns
      current = Setting.plugin_redmine_issue_tree_columns
      cols = current.is_a?(Hash) ? Array(current[KEY]).reject(&:blank?) : []
      cols.any? ? cols : legacy_default_columns
    end

    def self.legacy_default_columns
      raw = Setting.where(name: LEGACY_SETTING_NAME).limit(1).pluck(:value).first
      data = parse(raw)
      data.is_a?(Hash) ? Array(data[KEY]).reject(&:blank?) : []
    rescue StandardError
      []
    end

    def self.parse(raw)
      return raw unless raw.is_a?(String)
      YAML.safe_load(raw, permitted_classes: [Symbol, ActiveSupport::HashWithIndifferentAccess], aliases: true)
    end
  end
end
