.PHONY: lint typecheck build

lint:
	@printf '%s\n' 'lint completed'

typecheck:
	@printf '%s\n' 'fixture type error at src/app.ts:4' >&2
	@exit 2

build:
	@quality-check-fixture-missing-compiler
