// Pure helpers over a /simulate_file response.

export const MODELS = {
  neutral: { label: 'Neutral', help: 'Every genotype has the same fitness, so frequencies change by drift alone.' },
  beneficial: { label: 'Beneficial', help: 'Carriers of the ALT allele at the chosen SNP leave more offspring (fitness 1, 1.5, 2).' },
  deleterious: { label: 'Deleterious', help: 'Carriers of the ALT allele at the chosen SNP leave fewer offspring (fitness 1, 0.9, 0.8).' },
};

export function outcome(freq) {
  if (freq >= 1) return 'fixed';
  if (freq <= 0) return 'lost';
  return 'segregating';
}

export function summarize(result) {
  const start = result.trajectory[0];
  const final = result.final_frequencies;
  const rows = result.loci.map((locus, i) => ({
    ...locus,
    start: start[i],
    final: final[i],
    change: final[i] - start[i],
    outcome: outcome(final[i]),
  }));
  const counts = { fixed: 0, lost: 0, segregating: 0 };
  for (const r of rows) counts[r.outcome] += 1;
  return { rows, counts };
}

/** Percent with no false 0% or 100%: values just inside (0, 1) keep a decimal. */
export const pct = (f) => `${(f * 100).toFixed((f > 0 && f < 0.01) || (f > 0.99 && f < 1) ? 1 : 0)}%`;

export function headline(result, rows, counts) {
  const gens = `${result.generations.toLocaleString()} generation${result.generations === 1 ? '' : 's'}`;
  if (result.selected_locus != null) {
    const r = rows[result.selected_locus];
    const verb = r.outcome === 'fixed' ? 'fixed' : r.outcome === 'lost' ? 'was lost' : r.change >= 0 ? 'rose' : 'fell';
    const tail = r.outcome === 'segregating' ? ` from ${pct(r.start)} to ${pct(r.final)}` : ` (started at ${pct(r.start)})`;
    return `${r.id} ${verb}${tail} in ${gens} of ${result.selection_model} selection`;
  }
  return `After ${gens} of drift: ${counts.fixed} fixed, ${counts.lost} lost, ${counts.segregating} still segregating`;
}

const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

export function toCsv(result) {
  const header = ['generation', ...result.loci.map((l) => csvCell(l.id))];
  const lines = [header.join(',')];
  result.generation_index.forEach((g, t) => lines.push([g, ...result.trajectory[t]].join(',')));
  return lines.join('\n') + '\n';
}
