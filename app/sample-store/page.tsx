import { ProvenanceBadge } from '@/components/ProvenanceBadge'

// Placeholder for Phase 1 (the Luma Botanics B1 sample store).
export default function SampleStorePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-6 py-10">
      <div className="flex items-center gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Luma Botanics</h1>
        <ProvenanceBadge provenance={{ kind: 'sample' }} />
      </div>
      <p className="text-ink-muted">The fictional sample store (baseline B1) arrives in Phase 1.</p>
    </main>
  )
}
