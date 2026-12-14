# v0.3.480

# Test Core 0.3.480 — Current chat search + dehydrated floor preview (#222, #233)

- Keep the independent Session Tools chat-search popup and its existing literal, case-insensitive full-chat search, highlighted excerpts, 30-result pagination, IME handling, full-message expansion and native floor jump.
- Add a separate 「楼层预览」 tab; 「搜索」 remains the default. Preview reads and dehydrates chat content only after the user opens that tab.
- Browse inclusive 0-based ranges: 0–30 (including opening floor 0), then 31–60, 61–90, and so on. A compact range selector jumps directly to any segment.
- Show floor number, speaker and safe plain-text excerpts. Expand/collapse the full dehydrated message and jump to its original floor through the existing native host command.
- Preview strips complete nested <details> theatre blocks and never executes message HTML/JS/CSS or loads external media. Search mode retains its existing full-text behavior and highlighting.
- Switching back to Search cancels further preview work, unloads preview DOM, releases the preview snapshot and clears the page cache. The optional Worker is reused while the popup remains open and is terminated with its Blob URL on close.
- Reuse HostAdapter snapshots, bounded 8 MB text cache, serialized batches and cooperative main-thread fallback. Only the selected segment is dehydrated; no global history index, chat DOM scan, renderer takeover or virtualization change.
- Add regression coverage for nested details, 1800-floor segment boundaries, direct range selection, empty / floor-0 chats, preview cancellation, Worker reuse, expansion and native jump.
- Test channel only. ST Windows / ST iPhone / TT iPhone real-host acceptance remains pending. Stable Core 0.3.475, Stable Loader, Test Loader and Bootstrap 1.0.6 are unchanged.
