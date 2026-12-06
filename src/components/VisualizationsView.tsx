import { useState } from 'react';
import type { Artifact, SampleId, SeriesId } from '../lib/artifact-types';
import {
  SERIES_LABELS_FULL,
  SERIES_ORDER,
  SAMPLE_ORDER,
  type ScaleMode,
  getDetrendingSlices,
  getLevelSlice,
  getCycleSlice,
} from '../lib/artifact';
import TimeSeriesChart from './TimeSeriesChart';

export type VisualizationMode = 'detrend' | 'levels' | 'compare_cycles';

interface Props {
  artifact: Artifact;
  sampleId: SampleId;
  onSampleChange: (s: SampleId) => void;
  selectedSeries: SeriesId;
  onSeriesChange: (s: SeriesId) => void;
  compareList: SeriesId[];
  onCompareToggle: (s: SeriesId) => void;
}

export default function VisualizationsView({
  artifact,
  sampleId,
  onSampleChange,
  selectedSeries,
  onSeriesChange,
  compareList,
  onCompareToggle,
}: Props) {
  const params = new URLSearchParams(window.location.hash.split('?')[1] || '');
  const requestedMode = params.get('mode') || (params.get('rep') === 'level' ? 'levels' : params.get('rep') === 'cycle' ? 'compare_cycles' : 'detrend');
  const [mode, setMode] = useState<VisualizationMode>(['detrend', 'levels', 'compare_cycles'].includes(requestedMode) ? requestedMode as VisualizationMode : 'detrend');
  const [scale, setScale] = useState<ScaleMode>(params.get('scale') === 'aggregate' ? 'aggregate' : 'per_capita');

  const meta = SERIES_LABELS_FULL[selectedSeries];
  const sampleDef = artifact.sample_definitions[sampleId];

  // Group series by category for cleaner display
  const categories = ['Per-Capita Quantities', 'Factor Prices & Rates', 'Prices & Technology'];

  return (
    <div className="viz-container">
      {/* Visualizations Controls Toolbar */}
      <div className="panel explorer-controls">
      <div className="viz-toolbar">
        <fieldset className="selector mode-selector">
          <legend>View</legend>
          <div className="chips">
            <button
              type="button"
              className={`chip ${mode === 'detrend' ? 'on' : ''}`}
              aria-pressed={mode === 'detrend'}
              onClick={() => setMode('detrend')}
            >
              Detrending & Cycles
            </button>
            <button
              type="button"
              className={`chip ${mode === 'levels' ? 'on' : ''}`}
              aria-pressed={mode === 'levels'}
              onClick={() => setMode('levels')}
            >
              Economic Levels
            </button>
            <button
              type="button"
              className={`chip ${mode === 'compare_cycles' ? 'on' : ''}`}
              aria-pressed={mode === 'compare_cycles'}
              onClick={() => setMode('compare_cycles')}
            >
              Compare Cycles
            </button>
          </div>
        </fieldset>

        <fieldset className="selector sample-selector">
          <legend>Sample</legend>
          <div className="chips">
            {SAMPLE_ORDER.map((s) => (
              <button
                key={s}
                type="button"
                className={`chip ${sampleId === s ? 'on' : ''}`}
                aria-pressed={sampleId === s}
                onClick={() => onSampleChange(s)}
              >
                {artifact.sample_definitions[s].name.replace('Sample ', '')}
              </button>
            ))}
          </div>
        </fieldset>

        {mode !== 'compare_cycles' && meta.perCapitaApplicable && (
          <fieldset className="selector scale-selector">
            <legend>Scale</legend>
            <div className="chips">
              <button
                type="button"
                className={`chip ${scale === 'per_capita' ? 'on' : ''}`}
                aria-pressed={scale === 'per_capita'}
                onClick={() => setScale('per_capita')}
                title="Divided by civilian noninstitutional population aged 16+"
              >
                Per Capita
              </button>
              <button
                type="button"
                className={`chip ${scale === 'aggregate' ? 'on' : ''}`}
                aria-pressed={scale === 'aggregate'}
                onClick={() => setScale('aggregate')}
              >
                Aggregate
              </button>
            </div>
          </fieldset>
        )}
      </div>

      {mode === 'compare_cycles' ? (
      <fieldset className="selector">
        <legend>Variable (up to four)</legend>
        <div className="series-categories-grid">
          {categories.map((cat) => (
            <div key={cat} className="series-category-col">
              <span className="group-label">{cat}</span>
              <div className="chips">
                {SERIES_ORDER.filter((id) => SERIES_LABELS_FULL[id].category === cat).map((id) => {
                  const isSelected = compareList.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`chip ${isSelected ? 'on' : ''}`}
                      aria-pressed={isSelected}
                      onClick={() => onCompareToggle(id)}
                    >
                      {SERIES_LABELS_FULL[id].short}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </fieldset>
      ) : (
        <label className="variable-select">
          <span>Variable</span>
          <select value={selectedSeries} onChange={(e) => onSeriesChange(e.target.value as SeriesId)}>
            {SERIES_ORDER.map((id) => <option key={id} value={id}>{SERIES_LABELS_FULL[id].short}</option>)}
          </select>
        </label>
      )}
      </div>

      {/* View 1: Detrending & Cycles (Dual Panel: Log Data + Trend, then Cycle) */}
      {mode === 'detrend' && (() => {
        const { dataSlice, trendSlice, cycleSlice } = getDetrendingSlices(
          artifact,
          selectedSeries,
          sampleId,
          scale,
        );
        const isRate = selectedSeries === 'real_rate';

        return (
          <div className="stack">
            <div className="panel chart-panel">
              <div className="panel-head">
                <h3>
                  {meta.full} — {isRate ? 'Quarterly Rate' : 'Log Level'} &amp; Trend
                </h3>
                <p className="muted">
                  {sampleDef.name} · {meta.perCapitaApplicable && scale === 'aggregate' ? 'The overlay adds log population to the per-capita HP trend; it is not a separate aggregate HP fit.' : 'HP trend estimated within this sample (λ = 1600).'}
                </p>
              </div>

              <TimeSeriesChart
                slices={[dataSlice, trendSlice]}
                unitLabel={dataSlice.unit}
                lineStyles={['solid', 'dashed']}
                height={260}
              />
            </div>

            <div className="panel chart-panel">
              <div className="panel-head">
                <h3>{meta.short} — Business-Cycle Component</h3>
                <p className="muted">
                  Zero marks the estimated trend. {meta.perCapitaApplicable && scale === 'aggregate' ? 'This is the same per-capita HP cycle shown at per-capita scale.' : ''}
                </p>
              </div>

              <TimeSeriesChart
                slices={[cycleSlice]}
                unitLabel={cycleSlice.unit}
                zeroLine
                height={240}
              />

              <p className="footnote">
                <strong>Empirical construction:</strong> {artifact.series[selectedSeries].transformation}
              </p>
            </div>
          </div>
        );
      })()}

      {/* View 2: Economic Levels (Dollars per person vs Billions) */}
      {mode === 'levels' && (() => {
        const slice = getLevelSlice(artifact, selectedSeries, sampleId, scale);
        const isRate = selectedSeries === 'real_rate';

        return (
          <div className="panel chart-panel">
            <div className="panel-head">
              <h3>
                {meta.full} — {isRate ? 'Real Rate Level' : 'Economic Level'}
              </h3>
              <p className="muted">
                {sampleDef.name} · Units: <strong>{slice.unit}</strong>
              </p>
            </div>

            <TimeSeriesChart slices={[slice]} unitLabel={slice.unit} height={340} />

            <p className="footnote">
              <strong>Source lineage:</strong>{' '}
              {artifact.series[selectedSeries].source_series_ids.join(' + ')} from FRED / BLS / Fernald.
            </p>
          </div>
        );
      })()}

      {/* View 3: Compare Cycles (Multi-series overlay) */}
      {mode === 'compare_cycles' && (() => {
        const slices = compareList.map((id) => getCycleSlice(artifact, id, sampleId));
        const hasRate = compareList.includes('real_rate');

        return (
          <div className="panel chart-panel">
            <div className="panel-head">
              <h3>Comparative Business Cycles ({compareList.length} series)</h3>
              <p className="muted">
                {sampleDef.name} · Zero marks the estimated trend.
              </p>
            </div>

            {hasRate && (
              <p className="callout warn" style={{ margin: '0 0 12px 0' }}>
                The Real Rate is in quarterly decimal rate units (e.g. 0.01 = 1% / quarter). It is plotted alongside log deviations for timing comparison, but its amplitude scale is not directly comparable with logged quantities.
              </p>
            )}

            <TimeSeriesChart
              slices={slices}
              unitLabel="Cyclical deviation (log points / decimal rate)"
              zeroLine
              height={360}
            />

          </div>
        );
      })()}

      <p className="footnote">
        HP trends and cycles are sensitive to the sample window, especially near endpoints. Recent deviations can change as new observations arrive. These estimates are not a recession chronology or a causal decomposition.
      </p>
      {(mode === 'compare_cycles' ? compareList.includes('real_rate') : selectedSeries === 'real_rate') && (
        <p className="callout warn">Real-rate results are provisional: the Treasury input’s original monthly-to-quarterly convention is unverified. The ex-post rate uses realized next-quarter GDP-deflator inflation. See Methodology &amp; Provenance for the exact construction.</p>
      )}

      <p><a href="#/moments">See the moments table →</a></p>
    </div>
  );
}
