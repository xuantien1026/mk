# mk pipeline (headless, no Illustrator)

Small, fully tested primitives composed into production workflows. Phases and design
are in [`../docs/production-pipeline-plan.md`](../docs/production-pipeline-plan.md).

Requires Node 26.15.1 or newer (the latest LTS; see `.node-version`).

```
npm test     # runs every test/**/*.test.js and fails below 100% line/branch/function coverage
```

```
src/
  geometry/   matrix · bounds · bezier · path · scanline   (pure math on points and paths)
  elements/   element (constructors) · bounds · transform  (the element tree and its primitives)
```

Conventions: y-up coordinates in points (like PDF and Illustrator's document space);
elements are immutable plain objects; one small function per job, each with its own
tests in the matching `test/` folder.
