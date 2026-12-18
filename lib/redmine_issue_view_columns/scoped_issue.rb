require "delegate"

module RedmineIssueViewColumns
  # An issue whose #descendants is replaced by a narrower relation. Core's render_descendants_tree only reads
  # `issue.descendants`, so wrapping the parent makes core render just the rows we want (no 1000+ rows to throw away).
  class ScopedIssue < SimpleDelegator
    def initialize(issue, descendants)
      super(issue)
      @ivc_descendants = descendants
    end

    def descendants
      @ivc_descendants
    end
  end
end
