module RedmineIssueViewColumns
  module UserPreferencePatch
    def self.prepended(base)
      base.safe_attributes :subtasks_default_expand_limit_upper if base.respond_to?(:safe_attributes)
    end

    # Subtask trees with at most this many subtasks are expanded when the issue opens (0 = collapsed)
    def subtasks_default_expand_limit_upper
      (self[:subtasks_default_expand_limit_upper] || 0).to_i
    end

    def subtasks_default_expand_limit_upper=(val)
      self[:subtasks_default_expand_limit_upper] = val
    end
  end
end
