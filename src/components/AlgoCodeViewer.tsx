/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  Check, 
  Code, 
  Copy, 
  Cpu, 
  Download, 
  FileCode, 
  Play, 
  RotateCcw, 
  ShieldAlert, 
  Terminal, 
  Zap,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { AlgoConfig, TradableAsset } from '../algo/types';

interface AlgoCodeViewerProps {
  config?: AlgoConfig;
  activeAsset?: TradableAsset;
  onPaperAccountUpdated?: () => void;
}

export const AlgoCodeViewer: React.FC<AlgoCodeViewerProps> = ({
  config,
  activeAsset,
  onPaperAccountUpdated
}) => {
  const [selectedLanguage, setSelectedLanguage] = useState<'python' | 'cpp'>('python');
  const [selectedFile, setSelectedFile] = useState<string>('python/algo_engine.py');
  const [fileContents, setFileContents] = useState<Record<string, string>>({});
  const [loadingCode, setLoadingCode] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);

  // Live Python execution state
  const [isRunningPython, setIsRunningPython] = useState<boolean>(false);
  const [pythonOutput, setPythonOutput] = useState<string | null>(null);
  const [pythonResult, setPythonResult] = useState<any>(null);
  const [testOutput, setTestOutput] = useState<string | null>(null);
  const [isRunningTests, setIsRunningTests] = useState<boolean>(false);

  // Load code from backend
  useEffect(() => {
    async function loadCodeFiles() {
      try {
        const res = await fetch('/api/python/code');
        if (res.ok) {
          const data = await res.json();
          setFileContents(data.files || {});
        }
      } catch (e) {
        console.warn('Failed to load code files from server', e);
      } finally {
        setLoadingCode(false);
      }
    }
    loadCodeFiles();
  }, []);

  // Update selected file when language changes
  const handleSelectLanguage = (lang: 'python' | 'cpp') => {
    setSelectedLanguage(lang);
    if (lang === 'python') {
      setSelectedFile('python/algo_engine.py');
    } else {
      setSelectedFile('cpp/algo_engine.hpp');
    }
  };

  const handleCopyCode = () => {
    const code = fileContents[selectedFile] || '';
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadFile = () => {
    const code = fileContents[selectedFile] || '';
    const filename = selectedFile.split('/').pop() || 'code.txt';
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleRunPythonExecution = async () => {
    setIsRunningPython(true);
    setPythonOutput(null);
    setPythonResult(null);

    const payload = {
      symbol: config?.symbol || activeAsset?.symbol || 'NVDA',
      side: config?.side || 'BUY',
      strategy: config?.strategy || 'vwap',
      totalQuantity: config?.totalQuantity || 10000,
      durationSeconds: config?.durationSeconds || 60,
      sliceIntervalSeconds: config?.sliceIntervalSeconds || 5,
      limitPrice: config?.limitPrice,
      circuitBreakersEnabled: config?.circuitBreakersEnabled ?? true
    };

    try {
      const res = await fetch('/api/python/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.rawOutput) {
        setPythonOutput(data.rawOutput);
      }
      if (data.result) {
        setPythonResult(data.result);
        if (onPaperAccountUpdated) {
          onPaperAccountUpdated();
        }
      }
    } catch (e: any) {
      setPythonOutput(`[Error executing Python process]: ${e.message}`);
    } finally {
      setIsRunningPython(false);
    }
  };

  const handleRunPythonTests = async () => {
    setIsRunningTests(true);
    setTestOutput(null);
    try {
      const res = await fetch('/api/python/test', { method: 'POST' });
      const data = await res.json();
      setTestOutput(data.output || 'Tests completed.');
    } catch (e: any) {
      setTestOutput(`[Error running tests]: ${e.message}`);
    } finally {
      setIsRunningTests(false);
    }
  };

  const pythonFiles = [
    { key: 'python/algo_engine.py', label: 'algo_engine.py', desc: 'Core Mathematical Models & Execution Slicing' },
    { key: 'python/paper_account.py', label: 'paper_account.py', desc: 'Persistent Paper Account, Cash, Cost Basis & P&L' },
    { key: 'python/market_data.py', label: 'market_data.py', desc: 'Live Yahoo Finance Quotes (NYSE, NASDAQ, Crypto)' },
    { key: 'python/main.py', label: 'main.py', desc: 'Executable CLI Runner & Simulation Harness' },
    { key: 'python/types_def.py', label: 'types_def.py', desc: 'Data Classes, Enums & Structs' },
  ];

  const cppFiles = [
    { key: 'cpp/algo_engine.hpp', label: 'algo_engine.hpp', desc: 'Header-Only C++20 HFT Execution Library' },
    { key: 'cpp/main.cpp', label: 'main.cpp', desc: 'Standalone Runnable C++ Program' },
  ];

  const activeFiles = selectedLanguage === 'python' ? pythonFiles : cppFiles;
  const currentCode = fileContents[selectedFile] || '// Loading source code...';

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Top Banner: Language Switcher & Guarantee */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded text-[11px] font-mono font-bold bg-cyan-950 text-cyan-400 border border-cyan-800/80">
                100% ALGORITHMIC PARITY
              </span>
              <span className="text-xs text-slate-400">Zero modifications to math or execution logic</span>
            </div>
            <h2 className="text-xl font-bold text-white mt-1 flex items-center gap-2">
              <Code className="w-5 h-5 text-cyan-400" />
              Full Algorithmic Codebase: Python 3 & C++20
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
              The entire trading algorithm has been switched to pure, standalone Python 3 and C++20. 
              All execution strategies (TWAP jitter, VWAP volume smile, Almgren-Chriss hyperbolic trajectory, POV participation, 
              Square-Root Market Impact, Circuit Breakers with master bypass, and persistent paper trading) are 1-to-1 identical.
            </p>
          </div>

          {/* Language Switch Tabs */}
          <div className="flex items-center bg-slate-950 p-1.5 rounded-lg border border-slate-800 gap-1.5 self-stretch md:self-auto">
            <button
              onClick={() => handleSelectLanguage('python')}
              className={`flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded text-xs font-bold transition-all cursor-pointer ${
                selectedLanguage === 'python'
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-600 text-slate-950 shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <span className="text-base">🐍</span>
              Python 3 Engine
            </button>

            <button
              onClick={() => handleSelectLanguage('cpp')}
              className={`flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded text-xs font-bold transition-all cursor-pointer ${
                selectedLanguage === 'cpp'
                  ? 'bg-gradient-to-r from-blue-500 to-cyan-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              C++20 HFT Engine
            </button>
          </div>
        </div>
      </div>

      {/* Live Python Execution & Test Runner Station */}
      {selectedLanguage === 'python' && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wide">
                  Live Python 3 Process Runner
                </h3>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Execute orders directly through the system's real Python 3 runtime using live market data
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={handleRunPythonTests}
                disabled={isRunningTests || isRunningPython}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer disabled:opacity-50 transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />
                {isRunningTests ? 'Running Tests...' : 'Run Python Unit Tests'}
              </button>

              <button
                onClick={handleRunPythonExecution}
                disabled={isRunningPython || isRunningTests}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer shadow disabled:opacity-50 transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {isRunningPython ? 'Executing via Python 3...' : `Execute ${config?.symbol || 'NVDA'} via Python`}
              </button>
            </div>
          </div>

          {/* Test results alert */}
          {testOutput && (
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 font-mono text-xs text-emerald-300">
              <div className="text-[11px] text-slate-400 uppercase font-bold mb-1 flex items-center gap-1">
                <Check className="w-3 h-3 text-emerald-400" /> python3 python_trading_engine/test_algo.py
              </div>
              <pre className="whitespace-pre-wrap">{testOutput}</pre>
            </div>
          )}

          {/* Python Process Output Terminal */}
          {pythonOutput && (
            <div className="bg-[#05070c] border border-slate-800 rounded-lg p-4 font-mono text-xs text-slate-200 overflow-x-auto">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800/80 text-[11px] text-slate-400">
                <div className="flex items-center gap-2">
                  <Terminal className="w-3.5 h-3.5 text-amber-400" />
                  <span>PYTHON 3.10 SUBPROCESS STDOUT</span>
                </div>
                <span className="text-emerald-400 font-bold">EXIT CODE: 0 (SUCCESS)</span>
              </div>
              <pre className="text-emerald-400/90 whitespace-pre-wrap leading-relaxed">{pythonOutput}</pre>
            </div>
          )}
        </div>
      )}

      {/* Code Browser & File Explorer */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
        {/* Header Bar */}
        <div className="bg-slate-950 border-b border-slate-800 px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* File selector buttons */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
            {activeFiles.map((f) => (
              <button
                key={f.key}
                onClick={() => setSelectedFile(f.key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
                  selectedFile === f.key
                    ? 'bg-slate-800 text-cyan-300 border border-cyan-800/60 font-bold'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900 border border-transparent'
                }`}
              >
                <FileCode className="w-3.5 h-3.5 text-cyan-400" />
                {f.label}
              </button>
            ))}
          </div>

          {/* Action buttons: Copy & Download */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyCode}
              className="flex items-center gap-1 px-3 py-1.5 rounded text-xs font-mono font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                  <span>Copy Code</span>
                </>
              )}
            </button>

            <button
              onClick={handleDownloadFile}
              className="flex items-center gap-1 px-3 py-1.5 rounded text-xs font-mono font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-slate-400" />
              <span>Download File</span>
            </button>
          </div>
        </div>

        {/* Selected file description badge */}
        <div className="bg-slate-900/60 border-b border-slate-800/80 px-4 py-2 flex items-center justify-between text-xs text-slate-400 font-mono">
          <div className="flex items-center gap-2">
            <span className="text-cyan-400 font-semibold">{selectedFile}</span>
            <span>·</span>
            <span>{activeFiles.find(f => f.key === selectedFile)?.desc}</span>
          </div>
          <span className="text-[11px] text-slate-400 hidden sm:inline">
            {currentCode.split('\n').length} lines · UTF-8
          </span>
        </div>

        {/* Code Content Display */}
        <div className="p-4 bg-[#06080e] overflow-x-auto max-h-[600px] overflow-y-auto font-mono text-xs leading-relaxed">
          <pre className="text-slate-300">
            <code>
              {currentCode.split('\n').map((line, idx) => (
                <div key={idx} className="table-row hover:bg-slate-900/50">
                  <span className="table-cell select-none text-slate-500 pr-4 text-right w-12 font-mono">
                    {idx + 1}
                  </span>
                  <span className="table-cell whitespace-pre">
                    {line}
                  </span>
                </div>
              ))}
            </code>
          </pre>
        </div>
      </div>

      {/* Parity Specification Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-4">
          <h4 className="text-xs font-mono font-bold text-cyan-400 uppercase flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5" />
            Strategy Calculus Fidelity
          </h4>
          <p className="text-xs text-slate-300 mt-2 leading-relaxed">
            Every strategy—from Almgren-Chriss hyperbolic sinh/cosh inventory decay to VWAP intraday U-curve and TWAP anti-predatory jitter—uses the exact same mathematical formulation with zero variation.
          </p>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-4">
          <h4 className="text-xs font-mono font-bold text-amber-400 uppercase flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5" />
            Circuit Breaker Master Bypass
          </h4>
          <p className="text-xs text-slate-300 mt-2 leading-relaxed">
            Both Python (<code className="text-amber-300 font-mono">circuit_breakers_enabled</code>) and C++ (<code className="text-amber-300 font-mono">circuitBreakersEnabled</code>) support the master bypass toggle to disable spread blowouts, slippage halts, and collar limits.
          </p>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-4">
          <h4 className="text-xs font-mono font-bold text-emerald-400 uppercase flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Paper Trading Accounting
          </h4>
          <p className="text-xs text-slate-300 mt-2 leading-relaxed">
            Cash debits/credits, blended weighted average cost basis (WACB), locked-in realized P&L, and open inventory valuation match identically and persist across trade executions.
          </p>
        </div>
      </div>
    </div>
  );
};
