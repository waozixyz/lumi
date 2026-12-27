SDK ?= ../../ziran/ziran

.PHONY: check
check:
	$(SDK)/node_modules/.bin/tsc -p tsconfig.json
	$(SDK)/ziran check lumi.tsx
