.PHONY: check
check:
	@grep -qx 'title=correct' README.md || { printf '%s\n' 'Title check failed'; exit 1; }
	@grep -qx 'footer=correct' README.md || { printf '%s\n' 'Footer check failed'; exit 1; }
