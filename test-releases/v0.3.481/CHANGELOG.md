# v0.3.481

# Test Core 0.3.481 — Search UI alignment (#222, #233)

- Move the 搜索 and 楼层预览 tabs into the existing chat-search modal header, beside the title and before the close button.
- Use the shared host-themed native search input, with its built-in clear control; remove the separate 清空 and 搜索 buttons. Preserve automatic debounced input search, IME handling and Enter submission.
- Navigation 1.0.37: remove the redundant global-search clear button; keep the native in-field clear control and existing input-driven results.
- Preserve the on-demand dehydrated preview, existing search semantics, theme inheritance and host navigation behavior. No Stable, Bootstrap or Loader changes.
- Test channel only; physical ST/TT verification pending.
- Regression coverage: header tab placement, native search clearing, input-driven chat search, and removal of the redundant global search clear button.
