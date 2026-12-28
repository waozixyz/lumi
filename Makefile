SDK ?= ../../ziran/ziran

.PHONY: check
check:
	$(SDK)/node_modules/.bin/tsc -p tsconfig.json
	$(SDK)/ziran check lumi.tsx
	$(SDK)/ziran check portrait.test.tsx
	$(SDK)/ziran check motion.test.tsx
	$(SDK)/ziran check guide.test.tsx
