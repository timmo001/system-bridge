---
name: testing
license: Apache-2.0
description: Choose tests for their concrete regression value, avoid low-value coverage, and verify changes by exercising the real built behaviour. Use during implementation, fixes, planning, diagnosis, and code review when choosing verification, adding or changing tests, considering a missing-test finding, or when the user asks to test, check, or verify a change.
---

# Testing

## Tests Should Earn Their Place

- Add or request tests when they catch a meaningful failure or protect important behaviour that existing checks do not already cover. Ordinary cases can be worthwhile; a test does not need to cover a rare edge case.
- State the specific failure the test would catch and why that matters. An existing test file or helper, a convenient test seam, or the fact that code changed is not enough. Apply the same standard to new files and extra cases in existing files.
- Honour explicit user requests and repository requirements. Do not use TDD, red-green-refactor, or test-first workflows.
- Computations, data processing, utilities, config validation, and strategies are eligible areas, not automatic reasons to add tests. Size tests to the change: a small fix gets the check that proves it, a feature gets tests for its behaviour. Do not cover every scenario, chase coverage, mirror the implementation, or exhaustively test behaviour that changes often.
- Prefer tests that drive the real thing (the built app, a real process, real protocol traffic), such as Tear property and model tests (`tear`), over mocked ones. A mock or made-up fixture that only restates the implementation doesn't earn its place; a stand-in that speaks the real protocol can help, but never as the only proof.
- If the value is uncertain, skip the test and mention it in the final summary with what it would catch. A test with a clear benefit to the change needs no extra approval.
- A check you write only to prove a change (a script, a probe, a one-off test) is throwaway. Ask the user before keeping one as a permanent test, saying what it would catch, and don't use one to dodge a test the change needs.

## Rendering And Review

- Do not add rendering tests for views, panels, or components. This includes assertions about text, CSS classes, styles, slots, option defaults, and templates that only display context or helper data.
- Do not request new tests for visual components in review. For a clear visual change without screenshots or videos, suggest adding that evidence instead. Capturing it still requires the applicable browser permission.
- Test meaningful logic behind a UI at its existing boundary rather than building a rendering harness around it.
- Any test request must explain the meaningful failure left unprotected in the scoped change. Honour stricter repository prohibitions.

## Verification

- Prove the change works by using the real thing where you can: run the built command, app, service, or UI the way a user would. Unit and e2e tests are part of testing too, and may be exactly what the user means by "test it"; if the request doesn't make clear which, run the relevant suites and offer the real-world check as well rather than treating either one as the whole answer. On a Try-first repository whose rollout pushes before a separate post-live review, keep builder verification to quick checks and targeted proof and let the post-live reviewer own full multi-width browser proof rather than driving Chromium twice; on Check-first and external pull-request repositories, do the full real-use proof before pushing or opening the pull request.
- Run the real thing read-only by default: help output, status and list commands, dry runs, or reading live state. Do not write to real config, data, or accounts to prove a change.
- When a meaningful check would write, ask first and offer a safe target where the tool supports one: a throwaway directory, an overridden config or save location, or a separate profile or session. Use it only once the user agrees.
- When you offer or ask about a real-world check of something visible or interactive, make it a `:::question-multi` that offers evidence captures fitting the surface, not just whether to run it. For a web UI, a screenshot, before and after screenshots, or a screencast (with `browser-access` permission). For a terminal or TUI, a screen capture or a recorded session or video through `terminal-control`. For a desktop app or shell widget, a screenshot or a screen recording. Offer only what the available tools can capture, and put what you capture in the Inbox report: screenshots and short recordings (mp4, webm, mov or m4v) in the text beside what they show (`![alt](path)`, which plays a recording in place), and anything else as attachments.
- When you cannot run it yourself (hardware, a desktop session, credentials, or a running service you should not touch), tell the user exactly what to run or where to look and what they should see.
- Run relevant existing checks and repository-required validation. Prefer the smallest reliable check or direct observation for the changed behaviour.
- `task-runners` covers how to run checks.
- Only to back a claim about speed or a memory leak, not for an ordinary change, load `strobe` rather than asserting timings in a test.
- Keep tests split so a small change runs only the area it touches: a task per area (unit and property, model, browser suites, site checks) that takes the names to run, with an aggregate that runs them in parallel, never one task that runs everything in sequence. Smoke tests are a suite of their own or can run alone. Run the suites the change touches, not everything; big, slow suites run now and then from a scheduled job or automation, and a CI pass on the same commit counts as a run. Groundwork's [Testing](https://groundwork.timmo.dev/workflow/testing) page sets out the layout, naming and replay flags to copy.
- A delegated check runner must not weaken assertions.
- Maintain an existing test when an intentional behaviour change makes it stale; that does not authorise extra cases or broader coverage. Do not delete or weaken tests just to obtain a pass.
- Do not introduce test infrastructure, extract helpers, or redesign production code solely to make an optional test possible.
- After checks pass, broaden or repeat them only for new changes, failures, or unresolved concerns. State verification limits plainly.
- In a repository whose rollout pushes before review, the post-push review runs a light regression check: read the pushed change for what it could break and run the affected suites. It adds no permanent test unless the user agrees.
