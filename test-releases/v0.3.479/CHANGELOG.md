# v0.3.479

# Test Core 0.3.479 — Current chat search (#222)

- Add 搜索 alongside 新建 / 关闭 / 文件 in Session Tools. Open an independent Quick UI popup.
- Literal case-insensitive current-chat search, highlighted excerpts, full preview, 30 results per page and native floor jump.
- Search-only work starts on demand; bounded serial batches, optional Worker, cooperative fallback, cancellation and chat identity checks. No renderer takeover, virtualization, or previous/next chat.
- Retain already-published Organizer 1.0.68 and regex.grouping 1.0.1 source and artifacts; no changes to their behavior or acceptance state.
- ST/TT real-device verification pending. Test only. Stable Loader and Bootstrap unchanged.
