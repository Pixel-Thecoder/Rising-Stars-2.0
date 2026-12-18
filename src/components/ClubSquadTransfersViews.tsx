import React, { useState } from 'react';
import { GameState } from '../types/game';
import { ClubCrest } from './PlayerPortrait';
import { getLeagueStrengthInfo } from '../engine/leagueRankingEngine';
import { SIGNATURE_MOVES_BY_ID } from '../engine/signatureMovesEngine';

export const ClubView: React.FC<{ state: GameState }> = ({ state }) => {
  const club = state.clubs.find((c) => c.id === state.player.clubId)!;
  const country = state.countries.find((c) => c.id === club.countryId);
  const league = state.leagues.find((l) => l.id === club.leagueId);
  const leagueInfo = getLeagueStrengthInfo(state.leagueRankings, league?.id);
  const rivals = state.clubs.filter((c) => club.rivalryIds.includes(c.id));

  return (
    <div className="space-y-6">
      <div className="bg-[#101829] border border-white/8 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <ClubCrest
            shortName={club.shortName}
            primaryColor={club.primaryColor}
            secondaryColor={club.secondaryColor}
            size="lg"
          />
          <div>
            <h2 className="text-2xl font-bold text-white">{club.name}</h2>
            <p className="text-sm text-slate-300 mt-0.5">
              {country?.flag} {country?.name} · {league?.name} · {club.stadium} ({club.capacity.toLocaleString()})
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Manager: {club.manager.name} ({club.manager.formation} · {club.manager.tacticalStyle})
            </p>
          </div>
        </div>
        <div className="flex items-center gap-6">
          {leagueInfo && (
            <div>
              <p className="text-xs text-slate-400">League Strength</p>
              <p className="text-2xl font-bold text-emerald-400 tabular-nums">{leagueInfo.strengthScore.toFixed(1)}/100</p>
              <p className="text-[11px] text-slate-400 tabular-nums">World Rank #{leagueInfo.rank}</p>
            </div>
          )}
          <div>
            <p className="text-xs text-slate-400">Club Rep</p>
            <p className="text-2xl font-bold text-white tabular-nums">{club.reputation}/100</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Academy</p>
            <p className="text-2xl font-bold text-white tabular-nums">{club.academyRating}/20</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-2 text-xs">
          <h3 className="text-sm font-semibold text-white mb-3">Infrastructure & Finances</h3>
          <div className="flex justify-between py-1.5 border-b border-white/6"><span className="text-slate-400">Training Facilities</span><span className="font-mono tabular-nums text-white">{club.facilities}/20</span></div>
          <div className="flex justify-between py-1.5 border-b border-white/6"><span className="text-slate-400">Youth Academy</span><span className="font-mono tabular-nums text-white">{club.academyRating}/20</span></div>
          <div className="flex justify-between py-1.5 border-b border-white/6"><span className="text-slate-400">Coaching Quality</span><span className="font-mono tabular-nums text-white">{club.coachingQuality}/20</span></div>
          <div className="flex justify-between py-1.5 border-b border-white/6"><span className="text-slate-400">Transfer Budget</span><span className="font-mono tabular-nums text-emerald-400">${(club.transferBudget / 1000000).toFixed(1)}M</span></div>
          <div className="flex justify-between py-1.5"><span className="text-slate-400">Wage Budget</span><span className="font-mono tabular-nums text-white">${(club.wageBudget / 1000).toFixed(0)}k/wk</span></div>
        </div>

        <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-2 text-xs">
          <h3 className="text-sm font-semibold text-white mb-3">Manager Profile</h3>
          <div className="flex justify-between py-1.5 border-b border-white/6"><span className="text-slate-400">Head Coach</span><span className="text-white font-medium">{club.manager.name}</span></div>
          <div className="flex justify-between py-1.5 border-b border-white/6"><span className="text-slate-400">Preferred Formation</span><span className="text-white">{club.manager.formation}</span></div>
          <div className="flex justify-between py-1.5 border-b border-white/6"><span className="text-slate-400">Tactical Identity</span><span className="text-white">{club.manager.tacticalStyle}</span></div>
          <div className="flex justify-between py-1.5"><span className="text-slate-400">Youth Trust</span><span className="font-mono tabular-nums text-emerald-400">{club.manager.youthTrust}/100</span></div>
        </div>

        <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-3 text-xs">
          <h3 className="text-sm font-semibold text-white">Rivalries & Honors</h3>
          <div>
            <p className="text-slate-400 mb-1">Key Rivals</p>
            <p className="text-slate-200">{rivals.length > 0 ? rivals.map((r) => r.name).join(', ') : 'Regional domestic rivals'}</p>
          </div>
          <div>
            <p className="text-slate-400 mb-1">Recent Club Honors</p>
            <p className="text-slate-200">{club.trophies.length > 0 ? club.trophies.join(' · ') : 'Competing for domestic honors'}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export const SquadView: React.FC<{ state: GameState }> = ({ state }) => {
  const [tierFilter, setTierFilter] = useState<'All' | 'First Team' | 'Reserve' | 'Youth'>('All');
  const clubPlayers = state.aiPlayers.filter((a) => a.clubId === state.player.clubId);
  const filtered = clubPlayers
    .filter((p) => tierFilter === 'All' || p.squadTier === tierFilter)
    .sort((a, b) => b.ovr - a.ovr);

  return (
    <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-white">Club Squad & Academy Depth</h2>
        <div className="flex gap-1 p-1 rounded-lg bg-[#080E1A] border border-white/10">
          {(['All', 'First Team', 'Reserve', 'Youth'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTierFilter(t)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                tierFilter === t ? 'bg-emerald-600 text-white' : 'text-slate-300'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-slate-400 border-b border-white/8">
              <th className="text-left py-2">#</th>
              <th className="text-left py-2">Player</th>
              <th className="text-left py-2">Pos</th>
              <th className="text-left py-2">Tier</th>
              <th className="text-right py-2">Age</th>
              <th className="text-right py-2">OVR</th>
              <th className="text-right py-2">Apps</th>
              <th className="text-right py-2">G</th>
              <th className="text-right py-2">A</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-emerald-500/20 bg-emerald-950/20 text-emerald-300 font-semibold">
              <td className="py-2.5 font-mono tabular-nums">{state.player.shirtNumber}</td>
              <td className="py-2.5">{state.player.firstName} {state.player.surname} (You)</td>
              <td className="py-2.5">{state.player.primaryPosition}</td>
              <td className="py-2.5">{state.player.squadTier}</td>
              <td className="py-2.5 text-right font-mono tabular-nums">{state.player.age}</td>
              <td className="py-2.5 text-right font-mono tabular-nums">{state.player.ovr}</td>
              <td className="py-2.5 text-right font-mono tabular-nums">{state.player.stats.currentSeasonClub.appearances}</td>
              <td className="py-2.5 text-right font-mono tabular-nums">{state.player.stats.currentSeasonClub.goals}</td>
              <td className="py-2.5 text-right font-mono tabular-nums">{state.player.stats.currentSeasonClub.assists}</td>
            </tr>
            {filtered.map((pl) => {
              const sigNames = (pl.signatureMoves || [])
                .map((id) => SIGNATURE_MOVES_BY_ID.get(id)?.name)
                .filter(Boolean)
                .join(' · ');
              return (
                <tr key={pl.id} className="border-b border-white/5 last:border-0 text-slate-200">
                  <td className="py-2.5 font-mono tabular-nums text-slate-400">{pl.shirtNumber}</td>
                  <td className="py-2.5">
                    <span className="font-medium">{pl.name}</span>{' '}
                    <span className="text-slate-500">· {pl.nationality}</span>
                    {sigNames && <p className="text-[11px] text-emerald-400/90 mt-0.5">{sigNames}</p>}
                  </td>
                  <td className="py-2.5">{pl.position}</td>
                  <td className="py-2.5 text-slate-400">{pl.squadTier}</td>
                  <td className="py-2.5 text-right font-mono tabular-nums">{pl.age}</td>
                  <td className="py-2.5 text-right font-mono tabular-nums font-semibold text-white">{pl.ovr}</td>
                  <td className="py-2.5 text-right font-mono tabular-nums">{pl.seasonStats.appearances}</td>
                  <td className="py-2.5 text-right font-mono tabular-nums">{pl.seasonStats.goals}</td>
                  <td className="py-2.5 text-right font-mono tabular-nums">{pl.seasonStats.assists}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const TransfersView: React.FC<{
  state: GameState;
  onAcceptOffer: (offerId: string) => void;
  onRejectOffer: (offerId: string) => void;
  onRequestMove: (kind: 'Transfer' | 'Loan') => void;
  onSignSponsor: (id: string) => void;
}> = ({ state, onAcceptOffer, onRejectOffer, onRequestMove, onSignSponsor }) => {
  const pending = state.transferOffers.filter((o) => o.status === 'Pending');

  return (
    <div className="space-y-6">
      <div className="bg-[#101829] border border-white/8 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-400">
            Transfer Window: {state.transferWindowOpen ? 'Open' : 'Closed (Pre-Agreements Only)'}
          </p>
          <h2 className="text-lg font-bold text-white mt-0.5">
            Valuation ${(state.player.marketValue / 1000).toFixed(0)}k · Wage ${state.player.contract.weeklyWage.toLocaleString()}/wk
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Agent Guidance: {state.player.age <= 18 && state.player.squadTier !== 'First Team'
              ? 'Focus on Coach Trust and training to earn a professional contract or loan minutes.'
              : 'Strong seasonal form will attract offers from higher-reputation clubs.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onRequestMove('Loan')}
            className="px-4 py-2 rounded-lg bg-[#080E1A] hover:bg-white/5 border border-white/10 text-xs font-medium text-slate-200 cursor-pointer"
          >
            Request Loan Move
          </button>
          <button
            type="button"
            onClick={() => onRequestMove('Transfer')}
            className="px-4 py-2 rounded-lg bg-[#080E1A] hover:bg-white/5 border border-white/10 text-xs font-medium text-slate-200 cursor-pointer"
          >
            Request Transfer Listing
          </button>
        </div>
      </div>

      <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-semibold text-white">Active Contract & Transfer Offers ({pending.length})</h3>
        {pending.length === 0 ? (
          <p className="text-xs text-slate-400">
            No active offers right now. Perform well in matches or request a loan/transfer move to attract clubs.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pending.map((off) => {
              const targetClub = state.clubs.find((c) => c.id === off.clubId);
              const offLeagueInfo = getLeagueStrengthInfo(state.leagueRankings, targetClub?.leagueId);
              return (
                <div key={off.id} className="p-4 rounded-xl bg-[#080E1A] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-emerald-400">{off.type}</p>
                      <p className="text-base font-bold text-white">{off.countryFlag} {off.clubName}</p>
                      <p className="text-xs text-slate-400">
                        {off.leagueName}
                        {offLeagueInfo ? ` · Strength ${offLeagueInfo.strengthScore.toFixed(1)}/100 (#${offLeagueInfo.rank})` : ''}
                      </p>
                    </div>
                    <div className="text-right text-xs tabular-nums">
                      <p className="text-white font-semibold">${off.weeklyWage.toLocaleString()}/wk</p>
                      <p className="text-slate-400">{off.contractYears} yr · {off.promisedRole}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-2 border-t border-white/8">
                    <button
                      type="button"
                      onClick={() => onAcceptOffer(off.id)}
                      className="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Accept Offer
                    </button>
                    <button
                      type="button"
                      onClick={() => onRejectOffer(off.id)}
                      className="px-4 py-2 rounded-lg bg-[#101829] hover:bg-white/5 border border-white/10 text-slate-300 text-xs cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-white">Commercial & Sponsorship Opportunities</h3>
        {state.sponsorships.length === 0 ? (
          <p className="text-xs text-slate-400">Build national reputation (25+) through senior appearances to unlock boot and apparel endorsements.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {state.sponsorships.map((sp) => (
              <div key={sp.id} className="p-3.5 rounded-lg bg-[#080E1A] border border-white/8 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">{sp.brand} ({sp.category})</p>
                  <p className="text-xs text-slate-400 tabular-nums">+${sp.weeklyIncome.toLocaleString()}/wk · {sp.durationSeasons} seasons</p>
                </div>
                {sp.active ? (
                  <span className="text-xs font-medium text-emerald-400">Active</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSignSponsor(sp.id)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium cursor-pointer"
                  >
                    Sign Deal
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
