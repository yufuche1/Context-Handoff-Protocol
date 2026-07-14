# Branch Merge Example

This example shows parallel sales and legal branches joined by an explicit merge node.

`branch-nodes.json` keeps the branches small and visible:

- sales branch adds a renewal recommendation;
- legal branch adds a compliance caution;
- merge node keeps both and records the unresolved conflict.

CHP merge does not silently pick a winner. Consumers can inspect `conflicts` during replay.
This example demonstrates protocol-level merge semantics. It is not accepted by the v0.1 reference server unless the Branch Merge Profile is implemented.
