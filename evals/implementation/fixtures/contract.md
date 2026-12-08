# Synthetic identifier contract

A create request accepts a nonempty string name. Existing clients send ASCII
and Unicode names. An empty or whitespace-only name should be rejected with the
existing validation error before an identifier is allocated.
