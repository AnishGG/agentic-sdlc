#!/usr/bin/env bash
# Bootstrap the Agentic SDLC GitHub Issue label state machine on any repo.
# Usage: ./templates/scripts/setup-labels.sh owner/repo
set -euo pipefail

REPO="${1:-}"
if [ -z "$REPO" ]; then
  echo "Usage: $0 <owner/repo>" >&2
  exit 1
fi

gh label create "ready"             --repo "$REPO" --color "0E8A16" --description "Clear enough for autonomous implementation" --force
gh label create "p1"                --repo "$REPO" --color "D93F0B" --description "High priority — pick up first" --force
gh label create "p2"                --repo "$REPO" --color "FBCA04" --description "Normal priority" --force
gh label create "needs-input"       --repo "$REPO" --color "D876E3" --description "Needs quick discussion before building" --force
gh label create "wontfix"           --repo "$REPO" --color "FFFFFF" --description "Rejected — Scouts must never re-propose" --force
gh label create "agent-in-progress" --repo "$REPO" --color "1D76DB" --description "Currently being worked on by an agent branch/PR" --force
gh label create "agent-discovered"  --repo "$REPO" --color "5319E7" --description "Bug or improvement discovered by autonomous Scouts" --force
gh label create "agent-proposed"    --repo "$REPO" --color "BFD4F2" --description "Larger idea proposed by Scouts awaiting owner approval" --force

echo "✅ Agentic SDLC labels configured on ${REPO}."
