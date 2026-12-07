.PHONY: check lint test

check:
	$(MAKE) lint && $(MAKE) test

lint:
	@printf '%s\n' 'fixture lint failure' >&2
	@exit 2

test:
	@printf '%s\n' 'fixture tests invoked'
