# Iteration 02

Re-review of Step 5 (Maker iteration-02) on top of iteration-01 (Base d6f7c3d, Target 194c559; delta reviewed: 73e2d43..194c559).

- R130A-REV-001 (P2) resolved: `floating-portal-scroll-guard.ts` stops wheel/touchmove propagation on the CustomSelect, DatePicker and TimePicker portal roots, so the Radix Dialog `react-remove-scroll` document listener (bubble phase) no longer cancels popover scrolling. React also listens on the portal container (`document.body`), so this holds when the app root is `document` (Next.js app router). The Dialog lock for everything else is unchanged.
- Reviewer mutation check: with the handlers turned into no-ops, 3 of 5 tests in `floating-portal-scroll.test.tsx` fail (defaultPrevented=true); restored afterwards.
- R130A-REV-003 resolved (data-* forwarded to the CustomSelect trigger) and R130A-REV-004 resolved (option ids + aria-activedescendant while open; option index matches the items index).
- R130A-REV-002 stays an accepted, documented exception (test-only edits inside the R129 glob).
- The delta touches only `src/components/ui/**`; no R129 files, sql/**, or package.json.
- Not verified: real-browser or mobile touch scrolling (jsdom only).
