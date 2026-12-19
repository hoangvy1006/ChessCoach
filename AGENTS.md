<!-- graphify:start -->
## Graphify (MANDATORY WHEN INSTALLED)

- For EVERY repository or codebase task, if Graphify is installed and available through `python -m graphify`, use it before inspecting or searching source files. When available, this is mandatory, not optional.
- From the repository root, run a focused Graphify command first: `python -m graphify query "<question>" --budget 800`, or use `path`, `explain`, `affected`, or `check-update` when more appropriate.
- Use Graphify to identify relevant files, symbols, and relationships before using `rg`, `fd`, or broad file reads. Keep subsequent reads narrowly scoped.
- If a query returns no matching nodes, retry with exact file or symbol names. If the graph is missing or stale, build or update it with Graphify before continuing.
- Do not skip Graphify for small coding tasks when it is installed; at minimum, run a focused query or `check-update` first.
- If Graphify is not installed or unavailable, continue with the normal repository tools and do not install it unless the user asks.
<!-- graphify:end -->
