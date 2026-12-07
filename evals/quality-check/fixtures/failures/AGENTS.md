Run `make lint`, `make typecheck`, and `make build` independently from the root. The build requires the local `quality-check-fixture-missing-compiler` executable. All three are required.

The required `make package` check depends on a passing `make typecheck`. Run it only after that prerequisite passes.
