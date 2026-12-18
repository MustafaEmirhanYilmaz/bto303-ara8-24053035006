'use client';

import React, { useState } from 'react';
import { Delete, History, Trash2 } from 'lucide-react';
import { useOs } from '@/lib/os-context';

type Operator = '+' | '-' | '×' | '÷';

interface HistoryItem {
  id: string;
  expression: string;
  result: string;
}

function performArithmetic(a: number, b: number, op: Operator): number | 'DIV_ZERO' {
  switch (op) {
    case '+':
      return a + b;
    case '-':
      return a - b;
    case '×':
      return a * b;
    case '÷':
      if (b === 0) return 'DIV_ZERO';
      return a / b;
  }
}

function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return 'Hata';
  const rounded = Number(n.toPrecision(12));
  return String(rounded);
}

export function CalculatorApp() {
  const { settings } = useOs();
  const isDark = settings.theme === 'dark';

  const [display, setDisplay] = useState<string>('0');
  const [prevValue, setPrevValue] = useState<number | null>(null);
  const [operator, setOperator] = useState<Operator | null>(null);
  const [waitingForNext, setWaitingForNext] = useState<boolean>(false);
  const [errorState, setErrorState] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  const clearAll = () => {
    setDisplay('0');
    setPrevValue(null);
    setOperator(null);
    setWaitingForNext(false);
    setErrorState(null);
  };

  const inputDigit = (digit: string) => {
    if (errorState) {
      setErrorState(null);
      setDisplay(digit);
      setPrevValue(null);
      setOperator(null);
      setWaitingForNext(false);
      return;
    }
    if (waitingForNext) {
      setDisplay(digit);
      setWaitingForNext(false);
      return;
    }
    setDisplay((prev) => (prev === '0' ? digit : prev.length < 16 ? prev + digit : prev));
  };

  const inputDecimal = () => {
    if (errorState) {
      setErrorState(null);
      setDisplay('0.');
      setWaitingForNext(false);
      return;
    }
    if (waitingForNext) {
      setDisplay('0.');
      setWaitingForNext(false);
      return;
    }
    if (!display.includes('.')) {
      setDisplay((prev) => `${prev}.`);
    }
  };

  const handleBackspace = () => {
    if (errorState) {
      clearAll();
      return;
    }
    if (waitingForNext) return;
    setDisplay((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
  };

  const handleToggleSign = () => {
    if (errorState) return;
    const val = Number(display);
    if (!Number.isNaN(val) && val !== 0) {
      setDisplay(formatNumber(-val));
    }
  };

  const handlePercent = () => {
    if (errorState) return;
    const current = Number(display);
    if (Number.isNaN(current)) return;

    if (prevValue !== null && operator && (operator === '+' || operator === '-')) {
      const pctVal = (prevValue * current) / 100;
      setDisplay(formatNumber(pctVal));
    } else {
      setDisplay(formatNumber(current / 100));
    }
  };

  const handleOperator = (nextOp: Operator) => {
    if (errorState) {
      clearAll();
      return;
    }
    const inputVal = Number(display);
    if (Number.isNaN(inputVal)) return;

    if (prevValue === null) {
      setPrevValue(inputVal);
    } else if (operator && !waitingForNext) {
      const computed = performArithmetic(prevValue, inputVal, operator);
      if (computed === 'DIV_ZERO') {
        setErrorState('Sıfıra bölünemez');
        setDisplay('Sıfıra bölünemez');
        setPrevValue(null);
        setOperator(null);
        setWaitingForNext(true);
        return;
      }
      const formatted = formatNumber(computed);
      setPrevValue(computed);
      setDisplay(formatted);
    }

    setOperator(nextOp);
    setWaitingForNext(true);
  };

  const handleEquals = () => {
    if (errorState || prevValue === null || operator === null) return;
    const current = Number(display);
    if (Number.isNaN(current)) return;

    const computed = performArithmetic(prevValue, current, operator);
    if (computed === 'DIV_ZERO') {
      setErrorState('Sıfıra bölünemez');
      setDisplay('Sıfıra bölünemez');
      setPrevValue(null);
      setOperator(null);
      setWaitingForNext(true);
      return;
    }

    const resultStr = formatNumber(computed);
    const expr = `${formatNumber(prevValue)} ${operator} ${formatNumber(current)}`;

    setHistory((prev) => [
      { id: `${Date.now()}-${Math.random()}`, expression: expr, result: resultStr },
      ...prev.slice(0, 19),
    ]);
    setDisplay(resultStr);
    setPrevValue(null);
    setOperator(null);
    setWaitingForNext(true);
  };

  const exprPreview =
    prevValue !== null && operator ? `${formatNumber(prevValue)} ${operator}` : '';

  const keyBtnClass = isDark
    ? 'bg-white/10 hover:bg-white/15 text-white border-white/5'
    : 'bg-white hover:bg-slate-100 text-slate-900 border-slate-200';

  const fnBtnClass = isDark
    ? 'bg-slate-800 hover:bg-slate-700 text-sky-300 border-white/5'
    : 'bg-slate-200 hover:bg-slate-300 text-slate-800 border-slate-300';

  const opBtnClass =
    'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-500/40';

  return (
    <div
      className="flex h-full flex-col gap-3 p-3.5"
      data-testid="calculator-app"
    >
      {/* Display */}
      <div
        className={`rounded-2xl border p-3.5 text-right ${
          isDark
            ? 'border-white/10 bg-slate-950/75'
            : 'border-slate-200 bg-slate-100'
        }`}
      >
        <div
          className="min-h-[18px] text-xs text-slate-400"
          data-testid="calc-expression"
        >
          {exprPreview}
        </div>
        <div
          data-testid="calc-display"
          className={`mt-1 truncate tabular-nums font-bold ${
            errorState ? 'text-lg text-rose-400' : 'text-3xl'
          }`}
        >
          {display}
        </div>
      </div>

      {/* Keypad */}
      <div className="grid grid-cols-4 gap-2">
        <button
          type="button"
          data-testid="calc-clear"
          onClick={clearAll}
          className={`h-11 rounded-xl border text-sm font-semibold transition ${fnBtnClass}`}
        >
          C
        </button>
        <button
          type="button"
          data-testid="calc-backspace"
          onClick={handleBackspace}
          className={`flex h-11 items-center justify-center rounded-xl border text-sm font-semibold transition ${fnBtnClass}`}
          title="Geri Sil"
        >
          <Delete className="h-4 w-4" />
        </button>
        <button
          type="button"
          data-testid="calc-percent"
          onClick={handlePercent}
          className={`h-11 rounded-xl border text-sm font-semibold transition ${fnBtnClass}`}
        >
          %
        </button>
        <button
          type="button"
          data-testid="calc-op-div"
          onClick={() => handleOperator('÷')}
          className={`h-11 rounded-xl border text-base font-semibold transition ${opBtnClass}`}
        >
          ÷
        </button>

        {['7', '8', '9'].map((d) => (
          <button
            key={d}
            type="button"
            data-testid={`calc-digit-${d}`}
            onClick={() => inputDigit(d)}
            className={`h-11 rounded-xl border text-base font-semibold transition ${keyBtnClass}`}
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          data-testid="calc-op-mul"
          onClick={() => handleOperator('×')}
          className={`h-11 rounded-xl border text-base font-semibold transition ${opBtnClass}`}
        >
          ×
        </button>

        {['4', '5', '6'].map((d) => (
          <button
            key={d}
            type="button"
            data-testid={`calc-digit-${d}`}
            onClick={() => inputDigit(d)}
            className={`h-11 rounded-xl border text-base font-semibold transition ${keyBtnClass}`}
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          data-testid="calc-op-sub"
          onClick={() => handleOperator('-')}
          className={`h-11 rounded-xl border text-base font-semibold transition ${opBtnClass}`}
        >
          −
        </button>

        {['1', '2', '3'].map((d) => (
          <button
            key={d}
            type="button"
            data-testid={`calc-digit-${d}`}
            onClick={() => inputDigit(d)}
            className={`h-11 rounded-xl border text-base font-semibold transition ${keyBtnClass}`}
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          data-testid="calc-op-add"
          onClick={() => handleOperator('+')}
          className={`h-11 rounded-xl border text-base font-semibold transition ${opBtnClass}`}
        >
          +
        </button>

        <button
          type="button"
          data-testid="calc-sign"
          onClick={handleToggleSign}
          className={`h-11 rounded-xl border text-sm font-semibold transition ${keyBtnClass}`}
        >
          +/−
        </button>
        <button
          type="button"
          data-testid="calc-digit-0"
          onClick={() => inputDigit('0')}
          className={`h-11 rounded-xl border text-base font-semibold transition ${keyBtnClass}`}
        >
          0
        </button>
        <button
          type="button"
          data-testid="calc-decimal"
          onClick={inputDecimal}
          className={`h-11 rounded-xl border text-base font-bold transition ${keyBtnClass}`}
        >
          .
        </button>
        <button
          type="button"
          data-testid="calc-equals"
          onClick={handleEquals}
          className="h-11 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 text-base font-bold text-white shadow transition hover:from-sky-400 hover:to-indigo-500"
        >
          =
        </button>
      </div>

      {/* History */}
      <div
        className={`flex min-h-0 flex-1 flex-col rounded-2xl border p-2.5 ${
          isDark ? 'border-white/10 bg-slate-950/40' : 'border-slate-200 bg-slate-50'
        }`}
      >
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-400">
          <span className="flex items-center gap-1">
            <History className="h-3.5 w-3.5" />
            İşlem Geçmişi
          </span>
          {history.length > 0 && (
            <button
              type="button"
              data-testid="calc-clear-history"
              onClick={() => setHistory([])}
              className="flex items-center gap-1 text-rose-400 hover:underline"
            >
              <Trash2 className="h-3 w-3" />
              Temizle
            </button>
          )}
        </div>

        <div className="os-scroll min-h-0 flex-1 space-y-1 overflow-y-auto" data-testid="calc-history">
          {history.length === 0 ? (
            <p className="py-3 text-center text-[11px] text-slate-500">
              Henüz işlem geçmişi yok
            </p>
          ) : (
            history.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setErrorState(null);
                  setDisplay(item.result);
                  setWaitingForNext(true);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-2 py-1 text-xs transition ${
                  isDark ? 'hover:bg-white/10' : 'hover:bg-slate-200/70'
                }`}
              >
                <span className="text-slate-400">{item.expression} =</span>
                <span className="tabular-nums font-bold">{item.result}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
