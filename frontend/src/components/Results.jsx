import { useMemo, useState } from 'react';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Table, proportional, useTableSortable, useTableSortableState } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import TrajectoryChart from './TrajectoryChart';
import { MODELS, headline, pct, summarize, toCsv } from '../lib/results';

const OUTCOME_DOT = { fixed: 'success', lost: 'error', segregating: 'neutral' };
const OUTCOME_LABEL = { fixed: 'Fixed', lost: 'Lost', segregating: 'Segregating' };

function signedPct(change) {
  const v = Math.round(change * 100);
  return v === 0 ? '0 pts' : `${v > 0 ? '+' : '−'}${Math.abs(v)} pts`;
}

function downloadCsv(result) {
  const blob = new Blob([toCsv(result)], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${result.file.replace(/\.[^.]+$/, '') || 'simulation'}-trajectory.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/** Highlights a SNP in the chart while its table row is hovered or focused. */
function useRowFocusPlugin(setFocused) {
  return useMemo(
    () => ({
      rowModel: 'flat',
      transformBodyRow: (props, item) => ({
        ...props,
        htmlProps: {
          ...props.htmlProps,
          // Mouse and keyboard only: on touch a 'hover' would stick.
          onPointerEnter: (e) => e.pointerType === 'mouse' && setFocused(item.index),
          onPointerLeave: () => setFocused(null),
          onFocus: () => setFocused(item.index),
          onBlur: () => setFocused(null),
        },
      }),
    }),
    [setFocused],
  );
}

export default function Results({ result, isStale, staleNote, onReuseSeed }) {
  const { rows, counts } = useMemo(() => summarize(result), [result]);
  const [focused, setFocused] = useState(null);
  const { sortedData, sortConfig } = useTableSortableState({ data: rows });
  const sortPlugin = useTableSortable(sortConfig);
  const focusPlugin = useRowFocusPlugin(setFocused);
  const selected = result.selected_locus;
  const narrow = useMediaQuery('(max-width: 600px)');

  const columns = useMemo(
    () => [
      {
        key: 'id',
        header: 'SNP',
        sortable: true,
        width: narrow ? proportional(1, { minWidth: 112 }) : proportional(2, { minWidth: 88 }),
        renderCell: (r) => (
          <HStack gap={1.5} align="center">
            {r.index === selected && <span className="swatch swatch-selected" aria-hidden="true" />}
            <Text weight={r.index === selected ? 'semibold' : undefined}>{r.id}</Text>
            {r.index === selected && !narrow && (
              <Text type="supporting" color="secondary">
                selected
              </Text>
            )}
          </HStack>
        ),
      },
      { key: 'pos', header: 'Position', sortable: true, align: 'end', width: proportional(1, { minWidth: 104 }), renderCell: (r) => <Text hasTabularNumbers>{r.pos?.toLocaleString() ?? '–'}</Text> },
      { key: 'start', header: 'Start', sortable: true, align: 'end', width: proportional(1, { minWidth: 64 }), renderCell: (r) => <Text hasTabularNumbers>{pct(r.start)}</Text> },
      { key: 'final', header: 'Final', sortable: true, align: 'end', width: proportional(1, { minWidth: 64 }), renderCell: (r) => <Text hasTabularNumbers>{pct(r.final)}</Text> },
      {
        // Phone-only column: frequencies over the outcome, so nothing wraps mid-word.
        key: 'span',
        header: 'Result',
        sortable: { sortKey: 'final' },
        width: proportional(1.4, { minWidth: 136 }),
        renderCell: (r) => (
          <VStack gap={0.5}>
            <Text hasTabularNumbers>{`${pct(r.start)} → ${pct(r.final)}`}</Text>
            <HStack gap={1.5} align="center">
              <StatusDot variant={OUTCOME_DOT[r.outcome]} label={OUTCOME_LABEL[r.outcome]} />
              <Text type="supporting" color="secondary">
                {OUTCOME_LABEL[r.outcome]}
              </Text>
            </HStack>
          </VStack>
        ),
      },
      { key: 'change', header: 'Change', sortable: true, align: 'end', width: proportional(1, { minWidth: 104 }), renderCell: (r) => <Text hasTabularNumbers>{signedPct(r.change)}</Text> },
      {
        key: 'outcome',
        header: 'Outcome',
        sortable: true,
        width: proportional(1.5, { minWidth: 112 }),
        renderCell: (r) => (
          <HStack gap={1.5} align="center">
            <StatusDot variant={OUTCOME_DOT[r.outcome]} label={OUTCOME_LABEL[r.outcome]} />
            <Text>{OUTCOME_LABEL[r.outcome]}</Text>
          </HStack>
        ),
      },
    ],
    [selected, narrow],
  );
  // Phones get two columns that answer "what happened"; wider screens get
  // separate start, final and change columns plus position.
  const visibleColumns = useMemo(
    () =>
      columns.filter((c) => (narrow ? ['id', 'span'].includes(c.key) : c.key !== 'span')),
    [columns, narrow],
  );

  const droppedNote = result.sites_dropped > 0 ? ` (${result.sites_dropped} skipped)` : '';

  return (
    <Card padding={5}>
      <VStack gap={5} className={isStale ? 'results is-stale' : 'results'}>
        {staleNote && <Banner status="info" title={staleNote} collapsible={false} />}
        <VStack gap={2}>
          <Heading level={2} textWrap="balance">
            {headline(result, rows, counts)}
          </Heading>
          <HStack gap={4} wrap="wrap" align="center" aria-label="Outcome counts">
            {['fixed', 'lost', 'segregating'].map((k) => (
              <HStack key={k} gap={1.5} align="center">
                <StatusDot variant={OUTCOME_DOT[k]} label={OUTCOME_LABEL[k]} />
                <Text hasTabularNumbers>
                  <Text weight="semibold">{counts[k]}</Text> {k === 'segregating' ? 'still segregating' : k}
                </Text>
              </HStack>
            ))}
          </HStack>
        </VStack>

        <VStack gap={2}>
          <TrajectoryChart
            generations={result.generation_index}
            trajectory={result.trajectory}
            loci={result.loci}
            selected={selected}
            focused={focused}
          />
          <HStack gap={4} wrap="wrap" align="center" className="chart-legend">
            {selected != null && (
              <HStack gap={1.5} align="center">
                <span className="swatch swatch-selected" aria-hidden="true" />
                <Text type="supporting">{result.loci[selected].id}, under {result.selection_model} selection</Text>
              </HStack>
            )}
            <HStack gap={1.5} align="center">
              <span className="swatch swatch-fixed" aria-hidden="true" />
              <Text type="supporting" color="secondary">Ended fixed</Text>
            </HStack>
            <HStack gap={1.5} align="center">
              <span className="swatch swatch-lost" aria-hidden="true" />
              <Text type="supporting" color="secondary">Ended lost</Text>
            </HStack>
            <HStack gap={1.5} align="center">
              <span className="swatch swatch-other" aria-hidden="true" />
              <Text type="supporting" color="secondary">
                {selected != null ? 'Other SNPs (drift only)' : 'Each SNP'}
              </Text>
            </HStack>
          </HStack>
        </VStack>

        <Text type="supporting" color="secondary" display="block" textWrap="pretty">
          Each line is one SNP: the share of all chromosomes carrying its ALT allele. A SNP is fixed when that share
          reaches 100% and lost at 0%; with no mutation it then stays there. Point at or tab to a row in the table to
          trace that SNP.
        </Text>

        <MetadataList columns="multi" title={<Heading level={3}>Run</Heading>}>
          <MetadataListItem label="File">{result.file}</MetadataListItem>
          <MetadataListItem label="Population">
            {`${result.population_size.toLocaleString()} individuals × ${result.loci.length.toLocaleString()} SNPs${droppedNote}`}
          </MetadataListItem>
          <MetadataListItem label="Model">
            {`${MODELS[result.selection_model].label}, ${result.generations.toLocaleString()} generations`}
          </MetadataListItem>
          <MetadataListItem label="Seed">
            <HStack gap={2} align="center" wrap="wrap">
              <Text hasTabularNumbers>{result.seed}</Text>
              <Button label="Reuse seed" variant="ghost" size="sm" onClick={() => onReuseSeed(result.seed)} />
            </HStack>
          </MetadataListItem>
        </MetadataList>

        <VStack gap={2}>
          <HStack gap={2} align="center" justify="between" wrap="wrap">
            <Heading level={3}>Every SNP</Heading>
            <Button label="Download CSV" variant="secondary" size="sm" onClick={() => downloadCsv(result)} />
          </HStack>
          <VStack className="table-scroll" isScrollable>
            <Table
              data={sortedData}
              columns={visibleColumns}
              idKey="index"
              density="compact"
              hasHover
              plugins={{ sort: sortPlugin, focus: focusPlugin }}
            />
          </VStack>
        </VStack>
      </VStack>
    </Card>
  );
}
