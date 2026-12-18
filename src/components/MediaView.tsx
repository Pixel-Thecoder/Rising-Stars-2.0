import React, { useState } from 'react';
import { GameState, InterviewInvitation } from '../types/game';
import pressBg from '../assets/images/interview_press_bg_1797514440274.jpg';
import { Mic, Check, X } from 'lucide-react';

interface MediaViewProps {
  state: GameState;
  activeInterviewId: string | null;
  onSelectInterview: (id: string | null) => void;
  onSubmitInterview: (
    interviewId: string,
    answers: { questionId: string; optionId?: string; customText?: string }[]
  ) => void;
  onDeclineInterview: (interviewId: string) => void;
}

export const MediaView: React.FC<MediaViewProps> = ({
  state,
  activeInterviewId,
  onSelectInterview,
  onSubmitInterview,
  onDeclineInterview,
}) => {
  const [selectedOpts, setSelectedOpts] = useState<Record<string, string>>({});
  const [customTexts, setCustomTexts] = useState<Record<string, string>>({});

  const pending = state.interviews.filter((i) => i.status === 'Pending');
  const history = state.interviews.filter((i) => i.status === 'Completed' || i.status === 'Declined');
  const active: InterviewInvitation | undefined =
    state.interviews.find((i) => i.id === activeInterviewId && i.status === 'Pending') || pending[0];

  const handleAnswerAll = () => {
    if (!active) return;
    const payload = active.questions.map((q) => {
      const custom = customTexts[q.id]?.trim();
      if (custom) return { questionId: q.id, customText: custom };
      return { questionId: q.id, optionId: selectedOpts[q.id] || q.options[0].id };
    });
    onSubmitInterview(active.id, payload);
    setSelectedOpts({});
    setCustomTexts({});
  };

  return (
    <div className="space-y-6">
      {/* Press Zone Hero Banner */}
      <div className="relative rounded-xl overflow-hidden border border-white/10 bg-[#101829]">
        <img
          src={pressBg}
          alt="Post-match press zone"
          referrerPolicy="no-referrer"
          className="w-full h-44 object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#080E1A] via-[#080E1A]/85 to-transparent" />
        <div className="absolute inset-0 p-6 flex flex-col justify-end">
          <p className="text-xs font-medium text-emerald-400">Media & Press Relations</p>
          <div className="flex flex-wrap items-end justify-between gap-4 mt-1">
            <div>
              <h2 className="text-2xl font-bold text-white">Mixed Zone & Press Conferences</h2>
              <p className="text-xs text-slate-300 mt-1">
                Your responses shape supporter opinion, dressing-room trust, manager confidence, and national coverage.
              </p>
            </div>
            <div className="flex items-center gap-6">
              <div>
                <p className="text-xs text-slate-400">Media Reputation</p>
                <p className="text-2xl font-bold text-emerald-400 tabular-nums">{state.player.reputation.media}/100</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Supporter Opinion</p>
                <p className="text-2xl font-bold text-white tabular-nums">{state.player.supporterOpinion}/100</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Active / Pending Interview Screen */}
      {active ? (
        <div className="bg-[#101829] border border-emerald-500/35 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/8">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-emerald-500/15 text-emerald-400">
                <Mic className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-emerald-400">
                  {active.type} · {active.outlet}
                </p>
                <h3 className="text-lg font-bold text-white">
                  Journalist: {active.journalist} · {active.triggerReason}
                </h3>
                {active.matchSummary && (
                  <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                    {active.matchSummary.scoreline} · {active.matchSummary.competition} · Rating {active.matchSummary.userRating.toFixed(1)}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onDeclineInterview(active.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#080E1A] hover:bg-rose-950/40 border border-white/10 text-xs text-slate-300 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              Decline Interview
            </button>
          </div>

          <div className="space-y-6">
            {active.questions.map((q, qIdx) => (
              <div key={q.id} className="space-y-3">
                <p className="text-sm font-semibold text-white">
                  Q{qIdx + 1}: &ldquo;{q.question}&rdquo;
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {q.options.map((opt) => {
                    const isPicked = (selectedOpts[q.id] || q.options[0].id) === opt.id && !customTexts[q.id];
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSelectedOpts({ ...selectedOpts, [q.id]: opt.id });
                          setCustomTexts({ ...customTexts, [q.id]: '' });
                        }}
                        className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                          isPicked
                            ? 'bg-emerald-600/20 border-emerald-500 text-white'
                            : 'bg-[#080E1A] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-medium text-emerald-400">{opt.tone}</span>
                        </div>
                        <p className="text-sm">&ldquo;{opt.text}&rdquo;</p>
                      </button>
                    );
                  })}
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1" htmlFor={`custom_${q.id}`}>
                    Or give a custom quote (optional):
                  </label>
                  <input
                    id={`custom_${q.id}`}
                    value={customTexts[q.id] || ''}
                    onChange={(e) => setCustomTexts({ ...customTexts, [q.id]: e.target.value })}
                    placeholder="Type your own response to the press..."
                    className="w-full px-3.5 py-2 rounded-lg bg-[#080E1A] border border-white/10 text-sm text-white focus:border-emerald-500 outline-none"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-4 border-t border-white/8">
            <button
              type="button"
              onClick={handleAnswerAll}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer"
            >
              <Check className="w-4 h-4" />
              Submit Interview Answers
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-[#101829] border border-white/8 rounded-xl p-6">
          <h3 className="text-base font-semibold text-white">No Pending Media Requests</h3>
          <p className="text-xs text-slate-400 mt-1">
            Journalists will request interviews after landmark appearances—such as a first-team debut, standout rating, derby clash, trophy win, or World Cup fixture.
          </p>
        </div>
      )}

      {/* Pending queue if >1 */}
      {pending.length > 1 && (
        <div className="bg-[#101829] border border-white/8 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-3">Other Pending Invitations ({pending.length})</h3>
          <div className="flex flex-wrap gap-2">
            {pending.map((inv) => (
              <button
                key={inv.id}
                type="button"
                onClick={() => onSelectInterview(inv.id)}
                className="px-3 py-2 rounded-lg bg-[#080E1A] border border-white/10 text-xs text-slate-200 cursor-pointer"
              >
                {inv.type} · {inv.outlet}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Interview History */}
      <div className="bg-[#101829] border border-white/8 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-white mb-4">Interview History ({history.length})</h3>
        {history.length === 0 ? (
          <p className="text-xs text-slate-400">Completed and declined interviews will be archived here.</p>
        ) : (
          <div className="space-y-3">
            {history.map((item) => (
              <div key={item.id} className="p-4 rounded-lg bg-[#080E1A] border border-white/6 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-white">
                    {item.type} · {item.outlet} ({item.journalist})
                  </span>
                  <span className="text-slate-400 tabular-nums">
                    {item.date} · {item.status}
                  </span>
                </div>
                {item.questions.map((q) => {
                  const chosen = q.options.find((o) => o.id === q.selectedOptionId);
                  return (
                    <div key={q.id} className="text-xs space-y-1">
                      <p className="text-slate-400">Q: {q.question}</p>
                      {(chosen || q.customResponse) && (
                        <p className="text-slate-200">
                          A ({chosen?.tone || 'Custom'}): &ldquo;{q.customResponse || chosen?.text}&rdquo;
                        </p>
                      )}
                    </div>
                  );
                })}
                {item.mediaReaction && (
                  <p className="text-xs text-emerald-400 pt-1">
                    Press Reaction: {item.mediaReaction}
                    {item.consequencesSummary && item.consequencesSummary.length > 0
                      ? ` · ${item.consequencesSummary.join(', ')}`
                      : ''}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
