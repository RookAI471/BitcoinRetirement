import { useMemo, useState } from 'react';
import { DEFAULT_PATH, PricePathId } from '../models/PricePath';
import { buildRetirementPlan, firstPassingYear, OutcomeId, RetirementPlan } from '../simulation/retirementPlan';
import { RawPlanInputs, validatePlanInputs, ValidationResult } from '../simulation/validation';

export interface RetirementPlanState {
  raw: RawPlanInputs;
  setField: <K extends keyof RawPlanInputs>(field: K, value: RawPlanInputs[K]) => void;
  validation: ValidationResult;
  plan: RetirementPlan | null;
  /** What-if: earliest year retiring with today's holdings (no future savings) would have passed. */
  historicalYear: number | null;
  path: PricePathId;
  setPath: (path: PricePathId) => void;
  /** Percent odds as typed, keyed by outcome. */
  odds: Record<OutcomeId, string>;
  setOdds: (odds: Record<OutcomeId, string>) => void;
}

/** The app author's judgment, not a calculation. Must add up to 100. */
export const DEFAULT_ODDS: Record<OutcomeId, string> = {
  fasterGrowth: '8',
  normalRecovery: '40',
  slowRecovery: '25',
  repeatCrash: '5',
  slowerGrowth: '12',
  neverRecovers: '3',
  lostYears: '2',
  broken: '5'
};

const DEFAULT_INPUTS: RawPlanInputs = {
  bitcoinAmount: '0.1',
  cashAmount: '10000',
  annualWithdrawal: '60000',
  yearsUntilRetirement: '0',
  monthlySavingsEnabled: false,
  monthlySavingsAmount: '500'
};

export const useRetirementPlan = (livePrice: number | null, firstHistoryYear: number | null): RetirementPlanState => {
  const [raw, setRaw] = useState<RawPlanInputs>(DEFAULT_INPUTS);
  const [path, setPath] = useState<PricePathId>(DEFAULT_PATH);
  const [odds, setOdds] = useState<Record<OutcomeId, string>>(DEFAULT_ODDS);
  const validation = useMemo(() => validatePlanInputs(raw), [raw]);

  const plan = useMemo(() => {
    if (!validation.inputs || livePrice === null) return null;
    return buildRetirementPlan(validation.inputs, new Date(), livePrice, path);
  }, [validation.inputs, livePrice, path]);

  const historicalYear = useMemo(() => {
    if (!validation.inputs || firstHistoryYear === null) return null;
    const { bitcoinAmount, cashAmount, annualWithdrawal } = validation.inputs;
    return firstPassingYear(bitcoinAmount, cashAmount, annualWithdrawal, firstHistoryYear, new Date().getFullYear(), path);
  }, [validation.inputs, firstHistoryYear, path]);

  const setField = <K extends keyof RawPlanInputs>(field: K, value: RawPlanInputs[K]) =>
    setRaw(prev => ({ ...prev, [field]: value }));

  return { raw, setField, validation, plan, historicalYear, path, setPath, odds, setOdds };
};
