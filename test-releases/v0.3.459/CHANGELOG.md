# v0.3.459

# Test Core 0.3.459

This Test-only update adds more detailed startup timing for locally restored Runtime packages.

The startup report now separates:
- Creating the Blob and its object URL.
- Creating the script element.
- Inserting the script into the page.
- Waiting for the browser to finish loading and executing it.
- Resolving the package definition.
- Releasing the Blob URL.

The existing overall timing measurements remain available, so the new report can be compared with the previous startup stages.

**This is a diagnostic update, not a performance-speedup release.** It does not change package order, SHA-256 verification, package activation, failure handling or last-known-good rollback.

Stable Core 0.3.369, Stable Loader 0.3.9 and Bootstrap 1.0.6 are unchanged. Test Loader 0.3.12 remains the recommended loader.
