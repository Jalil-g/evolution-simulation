import { useCallback, useEffect, useRef, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Code } from '@astryxdesign/core/Code';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Heading } from '@astryxdesign/core/Heading';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import RunPanel from './components/RunPanel';
import Results from './components/Results';
import SceneBackdrop from './components/SceneBackdrop';
import { API_URL, ApiError, inspectFile, simulate } from './api';
import './App.css';

const DEFAULT_PARAMS = { generations: 200, selection: 'beneficial', locus: 0, seed: null };

/** True only after `active` has stayed true for `ms`, so quick runs do not flash a skeleton. */
function useDelayed(active, ms = 250) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!active) return undefined;
    const t = setTimeout(() => setLate(true), ms);
    return () => {
      clearTimeout(t);
      setLate(false);
    };
  }, [active, ms]);
  return active && late;
}

function ServerDownBanner({ message }) {
  return (
    <Banner
      status="error"
      title="The simulation server is not reachable"
      description={
        <Text>
          {message} Start it from <Code>backend/</Code> with <Code>uvicorn main:app</Code>, or set{' '}
          <Code>VITE_API_URL</Code> to where it runs.
        </Text>
      }
      collapsible={false}
    />
  );
}

export default function App() {
  const [file, setFile] = useState(null);
  const [check, setCheck] = useState({ state: 'idle' });
  const [params, setParams] = useState(DEFAULT_PARAMS);
  const [run, setRun] = useState({ state: 'idle', result: null, error: null });
  const [sampleLoading, setSampleLoading] = useState(false);
  const inspectAbort = useRef(null);
  const resultsRef = useRef(null);

  const running = run.state === 'running';
  const showSkeleton = useDelayed(running && !run.result);

  const chooseFile = useCallback(async (f) => {
    inspectAbort.current?.abort();
    setFile(f);
    if (!f) {
      setCheck({ state: 'idle' });
      return;
    }
    const controller = new AbortController();
    inspectAbort.current = controller;
    setCheck({ state: 'checking' });
    try {
      const info = await inspectFile(f, controller.signal);
      setCheck({ state: 'ok', info });
      setParams((p) => ({ ...p, locus: p.locus < info.loci.length ? p.locus : 0 }));
    } catch (err) {
      if (err.name === 'AbortError') return;
      setCheck({ state: 'error', message: err.message, kind: err.kind });
    }
  }, []);

  const loadSample = useCallback(async () => {
    setSampleLoading(true);
    try {
      const { default: text } = await import('../../backend/examples/sample.vcf?raw');
      await chooseFile(new File([text], 'sample.vcf', { type: 'text/plain' }));
    } finally {
      setSampleLoading(false);
    }
  }, [chooseFile]);

  const runSimulation = useCallback(async () => {
    setRun((r) => ({ ...r, state: 'running', error: null }));
    try {
      const result = await simulate({ file, ...params });
      setRun({ state: 'done', result, error: null });
      requestAnimationFrame(() => resultsRef.current?.focus({ preventScroll: false }));
    } catch (err) {
      const error = err instanceof ApiError ? err : new ApiError(String(err?.message ?? err));
      setRun((r) => ({ ...r, state: 'error', error }));
    }
  }, [file, params]);

  const serverDown =
    (check.state === 'error' && check.kind === 'network') || (run.state === 'error' && run.error.kind === 'network');

  return (
    <>
      <SceneBackdrop />
      <main className="shell">
        <header className="masthead">
          <Heading level={1} type="display-2" textWrap="balance">
            DNA Evolution Simulator
          </Heading>
          <Text type="large" color="secondary" display="block" textWrap="pretty">
            Upload a VCF, choose how selection acts, and watch allele frequencies drift, fix or vanish across
            generations.
          </Text>
        </header>

        <section className="workspace">
          <VStack gap={3} className="controls">
            {serverDown && <ServerDownBanner message={`No answer from ${API_URL}.`} />}
            <RunPanel
              file={file}
              check={check}
              onFile={chooseFile}
              onSample={loadSample}
              sampleLoading={sampleLoading}
              params={params}
              onParams={setParams}
              running={running}
              onRun={runSimulation}
            />
          </VStack>

          <VStack gap={3} className="output" ref={resultsRef} tabIndex={-1} aria-live="polite" aria-label="Results">
            {run.state === 'error' && run.error.kind !== 'network' && (
              <Banner status="error" title="The run did not complete" description={run.error.message} collapsible={false} />
            )}
            {run.result ? (
              <Results
                result={run.result}
                isStale={running}
                onReuseSeed={(seed) => setParams((p) => ({ ...p, seed }))}
              />
            ) : showSkeleton ? (
              <Card padding={5}>
                <VStack gap={4} aria-label="Simulating">
                  <Skeleton height={32} width="70%" />
                  <Skeleton height={280} index={1} />
                  <Skeleton height={20} width="40%" index={2} />
                </VStack>
              </Card>
            ) : (
              !running && (
                <VStack className="empty-hint" padding={5}>
                  <EmptyState
                    headingLevel={2}
                    title="Your first run shows up here"
                    description="A chart of every SNP’s ALT allele frequency, generation by generation, with the SNP under selection highlighted, then a table of where each one ended up."
                    actions={
                      !file && (
                        <Button label="Run the sample" variant="secondary" onClick={loadSample} isLoading={sampleLoading} />
                      )
                    }
                  />
                </VStack>
              )
            )}
          </VStack>
        </section>

        <footer className="colophon">
          <Text type="supporting" color="secondary" display="block" textWrap="pretty">
            Model: Wright-Fisher style. Constant population size; parents drawn in proportion to fitness, never
            selfing; one crossover per gamete, ignoring position; no mutation. Selection acts on one SNP.
          </Text>
          <Text type="supporting" color="secondary" display="block">
            3D DNA scene made with Spline. Hidden for reduced motion and on small screens.
          </Text>
        </footer>
      </main>
    </>
  );
}
