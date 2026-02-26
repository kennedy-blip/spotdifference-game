import React, { useState, useEffect, useCallback, useRef } from 'react';

interface Difference {
  x: number;
  y: number;
  found: boolean;
  id: number;
}

interface PatternElement {
  type: 'circle' | 'square' | 'triangle' | 'star' | 'diamond' | 'ring';
  x: number;
  y: number;
  size: number;
  color: string;
  rotation: number;
  id: number;
}

const COLORS = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#F8B500', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9'];

const App: React.FC = () => {
  const canvasWidth = 400;
  const canvasHeight = 400;

  const [leftCanvasElements, setLeftCanvasElements] = useState<PatternElement[]>([]);
  const [rightCanvasElements, setRightCanvasElements] = useState<PatternElement[]>([]);
  const [differences, setDifferences] = useState<Difference[]>([]);
  const [foundMarkers, setFoundMarkers] = useState<{ x: number; y: number; id: number }[]>([]);
  const [wrongClicks, setWrongClicks] = useState<{ x: number; y: number; id: number }[]>([]);
  const [foundCount, setFoundCount] = useState(0);
  const [time, setTime] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [gameWon, setGameWon] = useState(false);
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [showHint, setShowHint] = useState(false);

  const hintTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const getDifficultySettings = useCallback(() => {
    switch (difficulty) {
      case 'easy': return { numDifferences: 3, minSize: 30, baseElements: 40 };
      case 'medium': return { numDifferences: 5, minSize: 20, baseElements: 55 };
      case 'hard': return { numDifferences: 7, minSize: 15, baseElements: 70 };
    }
  }, [difficulty]);

  const generatePattern = useCallback(() => {
    const settings = getDifficultySettings();
    const numElements = settings.baseElements;
    const leftElements: PatternElement[] = [];
    const rightElements: PatternElement[] = [];

    const shapes: PatternElement['type'][] = ['circle', 'square', 'triangle', 'star', 'diamond', 'ring'];

    for (let i = 0; i < numElements; i++) {
      const element: PatternElement = {
        type: shapes[Math.floor(Math.random() * shapes.length)],
        x: Math.random() * (canvasWidth - 60) + 30,
        y: Math.random() * (canvasHeight - 60) + 30,
        size: Math.random() * 20 + settings.minSize,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        rotation: Math.random() * 360,
        id: i,
      };
      leftElements.push(element);
      rightElements.push({ ...element });
    }

    const newDifferences: Difference[] = [];
    const usedIndices = new Set<number>();

    for (let i = 0; i < settings.numDifferences; i++) {
      let idx = Math.floor(Math.random() * numElements);
      while (usedIndices.has(idx)) {
        idx = Math.floor(Math.random() * numElements);
      }
      usedIndices.add(idx);

      const diffType = Math.floor(Math.random() * 4);

      switch (diffType) {
        case 0:
          rightElements[idx].color = COLORS[(COLORS.indexOf(rightElements[idx].color) + 3) % COLORS.length];
          break;
        case 1:
          rightElements[idx].size += 15;
          break;
        case 2:
          rightElements[idx].type = shapes[(shapes.indexOf(rightElements[idx].type) + 1) % shapes.length];
          break;
        case 3:
          rightElements[idx].x += (Math.random() - 0.5) * 40 + 20;
          rightElements[idx].y += (Math.random() - 0.5) * 40 + 20;
          rightElements[idx].x = Math.max(30, Math.min(canvasWidth - 30, rightElements[idx].x));
          rightElements[idx].y = Math.max(30, Math.min(canvasHeight - 30, rightElements[idx].y));
          break;
      }

      newDifferences.push({
        x: rightElements[idx].x,
        y: rightElements[idx].y,
        found: false,
        id: i,
      });
    }

    setLeftCanvasElements(leftElements);
    setRightCanvasElements(rightElements);
    setDifferences(newDifferences);
    setFoundMarkers([]);
    setWrongClicks([]);
    setFoundCount(0);
    setTime(0);
    setTimerRunning(false);
    setGameStarted(false);
    setGameWon(false);
    setShowHint(false);
  }, [difficulty, getDifficultySettings]);

  useEffect(() => {
    generatePattern();
  }, []);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (timerRunning && !gameWon) {
      interval = setInterval(() => {
        setTime((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [timerRunning, gameWon]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (gameWon) return;

    if (!gameStarted) {
      setGameStarted(true);
      setTimerRunning(true);
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    let found = false;
    for (let i = 0; i < differences.length; i++) {
      if (!differences[i].found) {
        const distance = Math.sqrt(
          Math.pow(x - differences[i].x, 2) + Math.pow(y - differences[i].y, 2)
        );
        if (distance < 40) {
          const newDifferences = [...differences];
          newDifferences[i].found = true;
          setDifferences(newDifferences);
          setFoundMarkers((prev) => [...prev, { x: differences[i].x, y: differences[i].y, id: foundCount }]);
          const newFoundCount = foundCount + 1;
          setFoundCount(newFoundCount);

          if (newFoundCount === getDifficultySettings().numDifferences) {
            setTimerRunning(false);
            setGameWon(true);
          }
          found = true;
          break;
        }
      }
    }

    if (!found) {
      const clickId = Date.now();
      setWrongClicks((prev) => [...prev, { x, y, id: clickId }]);
      setTimeout(() => {
        setWrongClicks((prev) => prev.filter((c) => c.id !== clickId));
      }, 500);
    }
  };

  const handleShowHint = () => {
    setShowHint(true);
    if (hintTimeoutRef.current) {
      clearTimeout(hintTimeoutRef.current);
    }
    hintTimeoutRef.current = setTimeout(() => {
      setShowHint(false);
    }, 2000);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const drawPattern = (ctx: CanvasRenderingContext2D, elements: PatternElement[]) => {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    for (let i = 0; i < canvasWidth; i += 20) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, canvasHeight);
      ctx.stroke();
    }
    for (let i = 0; i < canvasHeight; i += 20) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(canvasWidth, i);
      ctx.stroke();
    }

    elements.forEach((element) => {
      ctx.save();
      ctx.translate(element.x, element.y);
      ctx.rotate((element.rotation * Math.PI) / 180);
      ctx.fillStyle = element.color;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;

      switch (element.type) {
        case 'circle':
          ctx.beginPath();
          ctx.arc(0, 0, element.size / 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          break;
        case 'square':
          ctx.fillRect(-element.size / 2, -element.size / 2, element.size, element.size);
          ctx.strokeRect(-element.size / 2, -element.size / 2, element.size, element.size);
          break;
        case 'triangle':
          ctx.beginPath();
          ctx.moveTo(0, -element.size / 2);
          ctx.lineTo(element.size / 2, element.size / 2);
          ctx.lineTo(-element.size / 2, element.size / 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          break;
        case 'star':
          ctx.beginPath();
          for (let i = 0; i < 5; i++) {
            const angle = ((i * 4 * Math.PI) / 5) - Math.PI / 2;
            const x = Math.cos(angle) * element.size / 2;
            const y = Math.sin(angle) * element.size / 2;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          break;
        case 'diamond':
          ctx.beginPath();
          ctx.moveTo(0, -element.size / 2);
          ctx.lineTo(element.size / 2, 0);
          ctx.lineTo(0, element.size / 2);
          ctx.lineTo(-element.size / 2, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          break;
        case 'ring':
          ctx.beginPath();
          ctx.arc(0, 0, element.size / 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.arc(0, 0, element.size / 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          break;
      }

      ctx.restore();
    });
  };

  useEffect(() => {
    const leftCanvas = document.getElementById('leftCanvas') as HTMLCanvasElement;
    const rightCanvas = document.getElementById('rightCanvas') as HTMLCanvasElement;

    if (leftCanvas && rightCanvas && leftCanvasElements.length > 0) {
      const leftCtx = leftCanvas.getContext('2d');
      const rightCtx = rightCanvas.getContext('2d');

      if (leftCtx && rightCtx) {
        drawPattern(leftCtx, leftCanvasElements);
        drawPattern(rightCtx, rightCanvasElements);
      }
    }
  }, [leftCanvasElements, rightCanvasElements]);

  const getUnfoundDifference = useCallback(() => {
    return differences.find((d) => !d.found);
  }, [differences]);

  const settings = getDifficultySettings();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-slate-100 to-slate-200 p-4 md:p-8">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-6">
          <h1 className="text-3xl md:text-4xl font-bold text-slate-800 mb-2">
            🔍 Spot the Difference
          </h1>
          <p className="text-slate-600">
            Find all {settings.numDifferences} differences between the two patterns
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-4 mb-6">
          <div className="bg-white rounded-xl shadow-lg p-4 flex items-center gap-3">
            <span className="text-2xl">⏱️</span>
            <div>
              <p className="text-xs text-slate-500 uppercase font-semibold">Time</p>
              <p className={`text-2xl font-bold ${timerRunning ? 'text-emerald-600' : 'text-slate-700'}`}>
                {formatTime(time)}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-4 flex items-center gap-3">
            <span className="text-2xl">🎯</span>
            <div>
              <p className="text-xs text-slate-500 uppercase font-semibold">Found</p>
              <p className="text-2xl font-bold text-slate-700">
                {foundCount} / {settings.numDifferences}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-4 flex items-center gap-3">
            <span className="text-2xl">⚡</span>
            <div>
              <p className="text-xs text-slate-500 uppercase font-semibold">Difficulty</p>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as 'easy' | 'medium' | 'hard')}
                className="text-lg font-bold text-slate-700 bg-transparent cursor-pointer focus:outline-none"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex justify-center gap-2 mb-6">
          {Array.from({ length: settings.numDifferences }).map((_, i) => (
            <div
              key={i}
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-300 ${i < foundCount ? 'bg-emerald-500 text-white scale-110' : 'bg-slate-200 text-slate-400'}`}
            >
              {i < foundCount ? '✓' : i + 1}
            </div>
          ))}
        </div>

        <div className="flex flex-col lg:flex-row justify-center items-center gap-4 mb-6">
          <div className="relative">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-sky-500 text-white px-4 py-1 rounded-full text-sm font-bold shadow-md">
              Original
            </div>
            <canvas
              id="leftCanvas"
              width={canvasWidth}
              height={canvasHeight}
              className="rounded-xl shadow-2xl border-4 border-slate-200 pointer-events-none"
            />
            <div className="absolute inset-0 pointer-events-none">
              {foundMarkers.map((marker) => (
                <div
                  key={marker.id}
                  className="absolute w-10 h-10 -ml-5 -mt-5 rounded-full border-4 border-emerald-500 bg-emerald-500 bg-opacity-30 animate-pulse pointer-events-none"
                  style={{ left: marker.x, top: marker.y }}
                >
                  <span className="absolute inset-0 flex items-center justify-center text-emerald-800 font-bold text-xs">✓</span>
                </div>
              ))}
              {showHint && getUnfoundDifference() && (
                <div
                  className="absolute w-12 h-12 -ml-6 -mt-6 rounded-full border-4 border-amber-400 bg-amber-400 bg-opacity-40 animate-ping pointer-events-none"
                  style={{ left: getUnfoundDifference()!.x, top: getUnfoundDifference()!.y }}
                />
              )}
            </div>
          </div>

          <div className="text-4xl font-black text-slate-300 hidden lg:block">VS</div>
          <div className="text-2xl font-black text-slate-300 lg:hidden">↓</div>

          <div className="relative">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-rose-500 text-white px-4 py-1 rounded-full text-sm font-bold shadow-md">
              Modified (Click Here!)
            </div>
            <div
              onClick={handleCanvasClick}
              className="relative cursor-crosshair rounded-xl shadow-2xl border-4 border-rose-200 hover:border-rose-400 transition-colors"
            >
              <canvas
                id="rightCanvas"
                width={canvasWidth}
                height={canvasHeight}
                className="rounded-lg pointer-events-none"
              />
              {foundMarkers.map((marker) => (
                <div
                  key={marker.id}
                  className="absolute w-10 h-10 -ml-5 -mt-5 rounded-full border-4 border-emerald-500 bg-emerald-500 bg-opacity-30 animate-pulse pointer-events-none"
                  style={{ left: marker.x, top: marker.y }}
                >
                  <span className="absolute inset-0 flex items-center justify-center text-emerald-800 font-bold text-xs">✓</span>
                </div>
              ))}
              {wrongClicks.map((click) => (
                <div
                  key={click.id}
                  className="absolute w-8 h-8 -ml-4 -mt-4 pointer-events-none"
                  style={{ left: click.x, top: click.y }}
                >
                  <span className="text-2xl text-red-500 font-bold">✕</span>
                </div>
              ))}
              {showHint && getUnfoundDifference() && (
                <div
                  className="absolute w-12 h-12 -ml-6 -mt-6 rounded-full border-4 border-amber-400 bg-amber-400 bg-opacity-40 animate-ping pointer-events-none"
                  style={{ left: getUnfoundDifference()!.x, top: getUnfoundDifference()!.y }}
                />
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-3 mb-6">
          <button
            onClick={generatePattern}
            className="bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white font-bold py-3 px-6 rounded-xl shadow-lg transition-all duration-200 transform hover:scale-105 flex items-center gap-2"
          >
            <span>🔄</span> New Game
          </button>
          <button
            onClick={() => setTimerRunning(!timerRunning)}
            disabled={!gameStarted || gameWon}
            className={`font-bold py-3 px-6 rounded-xl shadow-lg transition-all duration-200 transform hover:scale-105 flex items-center gap-2 ${timerRunning ? 'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white' : 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white'} disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none`}
          >
            {timerRunning ? (
              <>
                <span>⏸️</span> Pause
              </>
            ) : (
              <>
                <span>▶️</span> {gameStarted ? 'Resume' : 'Start Timer'}
              </>
            )}
          </button>
          <button
            onClick={handleShowHint}
            disabled={foundCount === settings.numDifferences}
            className="bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-500 hover:to-yellow-600 text-white font-bold py-3 px-6 rounded-xl shadow-lg transition-all duration-200 transform hover:scale-105 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
          >
            <span>💡</span> Hint
          </button>
        </div>

        {gameWon && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
            <div className="bg-gradient-to-br from-white to-slate-50 rounded-3xl shadow-2xl p-8 text-center max-w-md w-full transform animate-bounce-in">
              <div className="text-7xl mb-4">🎉</div>
              <h2 className="text-3xl font-black text-slate-800 mb-2">Congratulations!</h2>
              <p className="text-slate-600 mb-6">You found all {settings.numDifferences} differences!</p>
              <div className="bg-gradient-to-r from-emerald-50 to-teal-50 rounded-2xl p-6 mb-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center">
                    <p className="text-sm text-slate-500 font-semibold">Time</p>
                    <p className="text-3xl font-black text-emerald-600">{formatTime(time)}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-sm text-slate-500 font-semibold">Difficulty</p>
                    <p className="text-3xl font-black text-sky-600 capitalize">{difficulty}</p>
                  </div>
                </div>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={generatePattern}
                  className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-bold py-3 px-6 rounded-xl shadow-lg transition-all duration-200 transform hover:scale-105"
                >
                  Play Again
                </button>
                <button
                  onClick={() => setGameWon(false)}
                  className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-3 px-6 rounded-xl shadow-lg transition-all duration-200"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
            <span>📖</span> How to Play
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-sky-100 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-sky-600 font-bold">1</span>
              </div>
              <div>
                <p className="font-semibold text-slate-700">Compare Patterns</p>
                <p className="text-sm text-slate-500">Look carefully at both patterns side by side</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-emerald-100 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-emerald-600 font-bold">2</span>
              </div>
              <div>
                <p className="font-semibold text-slate-700">Click Differences</p>
                <p className="text-sm text-slate-500">When you spot a difference, click on it in the right image</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-amber-100 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-amber-600 font-bold">3</span>
              </div>
              <div>
                <p className="font-semibold text-slate-700">Find All</p>
                <p className="text-sm text-slate-500">Find all differences to win the game!</p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-center text-slate-500 text-sm">
          Tip: Differences can be color, size, shape, or position changes
        </p>
      </div>
    </div>
  );
};

export default App;