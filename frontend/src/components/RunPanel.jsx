import { useMediaQuery } from '@astryxdesign/core/hooks';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { FileInput } from '@astryxdesign/core/FileInput';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { HStack } from '@astryxdesign/core/HStack';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { Slider } from '@astryxdesign/core/Slider';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { MODELS, pct } from '../lib/results';

export const MAX_GENERATIONS = 2000;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

const GENERATION_MARKS = [500, 1000, 1500, 2000].map((value) => ({ value, label: value.toLocaleString() }));

function fileStatus(check) {
  // An unreachable server is reported once, in the page banner, not as a file problem.
  if (check.state === 'error' && check.kind !== 'network') return { type: 'error', message: check.message };
  if (check.state === 'ok' && check.info.sites_dropped > 0) {
    const n = check.info.sites_dropped;
    return {
      type: 'warning',
      message: `${n} site${n === 1 ? '' : 's'} skipped (missing, haploid or multi-allelic genotypes).`,
    };
  }
  return undefined;
}

function fileDescription(check) {
  if (check.state === 'checking') return 'Reading the file…';
  if (check.state === 'error' && check.kind === 'network') return 'Not checked yet: the server is not reachable.';
  if (check.state === 'ok') {
    const { population_size: n, loci } = check.info;
    return `${n.toLocaleString()} individuals × ${loci.length.toLocaleString()} SNPs`;
  }
  return 'Phased or unphased diploid genotypes, biallelic SNPs, up to 10 MB.';
}

/**
 * The run form: data, then model, then one Run action whose caption reads the
 * whole run back as a sentence.
 */
export default function RunPanel({ file, check, onFile, onSample, sampleLoading, params, onParams, running, onRun }) {
  const { generations, selection, locus, seed } = params;
  // Equal-width segments truncate "Deleterious" on phones; let them hug there.
  const narrow = useMediaQuery('(max-width: 480px)');
  const info = check.state === 'ok' ? check.info : null;
  const set = (patch) => onParams({ ...params, ...patch });
  const ready = Boolean(info) && !running;

  const lociOptions = info
    ? info.loci.map((l, i) => ({
        value: String(i),
        label: l.id,
        description: `${l.chrom}:${l.pos ?? '?'} · starts at ${pct(info.initial_frequencies[i])}`,
      }))
    : [];

  const target = info?.loci[locus]?.id;
  const caption = !file
    ? 'Choose a VCF file, or try the sample, to run.'
    : check.state === 'checking'
      ? 'Checking the file…'
      : check.state === 'error'
        ? check.kind === 'network'
          ? 'Start the server, then press Retry above.'
          : 'Fix the file problem above to run.'
        : selection === 'neutral'
          ? `Neutral drift across all ${info.loci.length} SNPs of ${info.population_size} individuals.`
          : `${MODELS[selection].label} selection on ${target}, across ${info.population_size} individuals.`;

  return (
    <Card className="panel" padding={5}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) onRun();
        }}
        aria-busy={running}
      >
        <FormLayout>
          <VStack gap={2}>
            <FileInput
              label="Genotype file (VCF)"
              mode="dropzone"
              accept=".vcf,.txt,text/plain"
              value={file}
              onChange={(f) => onFile(Array.isArray(f) ? f[0] ?? null : f)}
              description={fileDescription(check)}
              isLoading={check.state === 'checking'}
              isDisabled={running}
              status={fileStatus(check)}
            />
            <HStack gap={2} align="center" wrap="wrap">
              <Button
                label="Try the sample file"
                variant="ghost"
                size="sm"
                onClick={onSample}
                isLoading={sampleLoading}
                isDisabled={running}
              />
              <Text type="supporting" color="secondary">
                100 individuals × 50 SNPs, synthetic
              </Text>
            </HStack>
          </VStack>

          <VStack gap={1}>
            <Text type="label" weight="medium" id="generations-label">
              Generations
            </Text>
            <HStack gap={3} align="center" className="generations-row">
              <Slider
                label="Generations"
                isLabelHidden
                min={1}
                max={MAX_GENERATIONS}
                value={generations}
                onChange={(v) => set({ generations: v })}
                valueDisplay="none"
                marks={GENERATION_MARKS}
                isDisabled={running}
                containerClassName="generations-slider"
              />
              <NumberInput
                label="Generations (exact)"
                isLabelHidden
                value={generations}
                onChange={(v) => set({ generations: Math.min(MAX_GENERATIONS, Math.max(1, Math.round(v || 1))) })}
                min={1}
                max={MAX_GENERATIONS}
                isIntegerOnly
                isDisabled={running}
                width={104}
              />
            </HStack>
            <Text type="supporting" color="secondary">
              Tens of generations show drift; hundreds show fixation and loss.
            </Text>
          </VStack>

          <VStack gap={1}>
            <Text type="label" weight="medium" id="selection-label">
              Selection
            </Text>
            <SegmentedControl
              label="Selection model"
              value={selection}
              onChange={(v) => set({ selection: v })}
              isDisabled={running}
              layout={narrow ? 'hug' : 'fill'}
            >
              {Object.entries(MODELS).map(([value, m]) => (
                <SegmentedControlItem key={value} value={value} label={m.label} />
              ))}
            </SegmentedControl>
            <Text type="supporting" color="secondary">
              {MODELS[selection].help}
            </Text>
          </VStack>

          <HStack gap={3} wrap="wrap" align="start" className="field-pair">
            <Selector
              label="SNP under selection"
              options={lociOptions}
              value={info ? String(locus) : undefined}
              onChange={(v) => set({ locus: Number(v) })}
              hasSearch={lociOptions.length > 8}
              searchPlaceholder="Search SNP id"
              placeholder={info ? 'Choose a SNP' : 'Load a file first'}
              isDisabled={!info || selection === 'neutral' || running}
              disabledMessage={!info ? 'Load a file to list its SNPs.' : 'Neutral runs apply no selection.'}
              presentation="adaptive"
              width="100%"
              containerClassName="field-grow"
            />
            <NumberInput
              label="Seed"
              isOptional
              value={seed}
              onChange={(v) => set({ seed: Number.isFinite(v) ? Math.max(0, Math.round(v)) : null })}
              min={0}
              max={4294967295}
              isIntegerOnly
              hasClear
              placeholder="Random"
              labelTooltip="Same file, settings and seed give the same result. Leave empty for a new random run."
              isDisabled={running}
              width={160}
            />
          </HStack>

          <VStack gap={1.5}>
            <Button
              type="submit"
              variant="primary"
              size="lg"
              width="100%"
              label={running ? 'Simulating…' : `Run ${generations.toLocaleString()} generation${generations === 1 ? '' : 's'}`}
              isLoading={running}
              isDisabled={!info}
            />
            <Text type="supporting" color="secondary" justify="center" display="block">
              {caption}
            </Text>
          </VStack>
        </FormLayout>
      </form>
    </Card>
  );
}
