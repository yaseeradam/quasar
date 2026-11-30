import React from 'react';
import type { OpponentRacerState } from './3d/SpeedwayScene3D';

interface SpeedwayFallback2DProps {
  playerName: string;
  playerProgress: number;
  playerBoosting: boolean;
  opponents: OpponentRacerState[];
}

/**
 * Automatic Zero-GPU / Low-Spec School PC 2D Speedway Mode.
 * Ensures classroom typing lessons never halt even on blacklisted WebGL drivers.
 */
export const SpeedwayFallback2D: React.FC<SpeedwayFallback2DProps> = ({
  playerName,
  playerProgress,
  playerBoosting,
  opponents,
}) => {
  const lanes = [
    { id: 'player', name: `${playerName} (You)`, progress: playerProgress, color: '#36D5F2', isPlayer: true },
    ...opponents.map((o) => ({
      id: o.id,
      name: o.name,
      progress: o.progress,
      color: o.color,
      isPlayer: false,
    })),
  ];

  return (
    <div className="relative flex h-full w-full flex-col justify-center overflow-hidden bg-gradient-to-b from-[#0B1020] via-[#171D38] to-[#0B1020] px-10 pb-44 pt-20">
      <div className="mx-auto w-full max-w-4xl rounded-2xl border border-[#36D5F2]/30 bg-[#0B1020]/80 p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between text-xs uppercase tracking-widest text-[#A8B3D1]">
          <span>2D High-Performance Lab Mode</span>
          <span className="text-[#43C98B]">Finish Line →</span>
        </div>
        <div className="space-y-4">
          {lanes.map((lane) => (
            <div key={lane.id} className="relative">
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className={lane.isPlayer ? 'font-bold text-[#36D5F2]' : 'text-[#A8B3D1]'}>
                  {lane.name}
                </span>
                <span className="font-mono-stats text-white">{Math.round(lane.progress * 100)}%</span>
              </div>
              <div className="relative h-9 overflow-hidden rounded-xl border border-white/10 bg-[#171D38]">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${Math.max(4, Math.min(100, lane.progress * 100))}%`,
                    background: `linear-gradient(90deg, ${lane.color}33, ${lane.color})`,
                  }}
                />
                <div
                  className="absolute top-1/2 -translate-y-1/2 transition-all duration-150"
                  style={{ left: `calc(${Math.min(94, lane.progress * 94)}% )` }}
                >
                  <div
                    className={`h-5 w-10 rounded-md border border-white/50 shadow-lg ${
                      lane.isPlayer && playerBoosting ? 'ring-2 ring-[#FFB547]' : ''
                    }`}
                    style={{ backgroundColor: lane.color }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
