# n8n workflows

Empty in Phase 1. Phase 6 adds exported n8n workflows for the weekly sourcing run
(blueprint §8): scheduled trigger (Monday, Europe/Brussels), authorized source adapters
only, idempotent imports, run logging and weekly summary. Workflows call TalentScope
server endpoints; they never hold database service keys in exported JSON.
