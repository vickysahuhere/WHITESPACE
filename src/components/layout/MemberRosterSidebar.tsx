import React, { useState, useEffect } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAudio } from '../../context/AudioContext';
import { webrtcStage, ChannelOccupant } from '../../services/webrtcStage';
import { appwriteSync } from '../../services/appwriteSync';
import { Mic, MicOff, VolumeX, Settings, Radio, Monitor, ShieldCheck } from 'lucide-react';

interface MemberRosterSidebarProps {
  onOpenMemberModal: () => void;
}

/**
 * Discord-style right-side Member Roster showing verified online/in-voice status & Admin badges.
 * Opens Member Directory for profile inspection or Admin management (never allows unauthorized switching).
 */
export const MemberRosterSidebar: React.FC<MemberRosterSidebarProps> = ({ onOpenMemberModal }) => {
  const {
    activeSpace,
    members,
    activeMember,
    audioState,
    activeVoiceChannel
  } = useWorkspace();
  const { isMicOn, isDeafened } = useAudio();
  const [occupantsByChannel, setOccupantsByChannel] = useState<Record<string, ChannelOccupant[]>>({});

  useEffect(() => {
    return webrtcStage.subscribeChannelPresence(map => setOccupantsByChannel(map));
  }, [activeSpace.id]);

  const isLocalJoined = audioState.stageActive || webrtcStage.getIsConnected();
  const isLocalSpeaking = isLocalJoined && isMicOn && !audioState.muted && !isDeafened;
  const isLocalSharing = !!webrtcStage.getScreenStream();
  const channelOccs = occupantsByChannel[activeVoiceChannel.id] || [];
  const remoteOccs = channelOccs.filter(o => o.memberId !== activeMember.id);
  const voiceCount = (isLocalJoined ? 1 : 0) + remoteOccs.length;

  const onlineMembers = members.filter(m => m.id === activeMember.id);
  const standbyMembers = members.filter(m => m.id !== activeMember.id);

  return (
    <aside className="w-64 h-full bg-[#0A0A0E] border-l border-[#1C1C24] flex flex-col shrink-0 select-none">
      {/* Header */}
      <div className="h-13 px-4 border-b border-[#1A1A22] flex items-center justify-between shrink-0">
        <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#8A8A98]">
          Members // {members.length}
        </span>
        <button
          type="button"
          onClick={onOpenMemberModal}
          title="Open Member Directory & Profile"
          className="interactive-press p-2 rounded-xl text-[#8A8A98] hover:text-[#FFFFFF] hover:bg-[#16161E] transition-colors"
        >
          <Settings size={15} />
        </button>
      </div>

      {/* Scrollable Member Groups */}
      <div className="flex-1 overflow-y-auto p-3 space-y-5 custom-scrollbar">
        {/* Live Voice Stage Group */}
        {(isLocalJoined || remoteOccs.length > 0) && (
          <div>
            <div className="px-2 pb-2 flex items-center justify-between text-[11px] font-mono font-bold uppercase tracking-wider text-[#FF7847]">
              <span className="flex items-center gap-1.5">
                <Radio size={12} className="text-[#FF5A1F]" />
                <span>In Voice — {voiceCount}</span>
              </span>
              <span className="text-[#6E6E7C] truncate max-w-[88px]">{activeVoiceChannel.name}</span>
            </div>

            <div className="space-y-1.5">
              {isLocalJoined && (
                <button
                  type="button"
                  onClick={onOpenMemberModal}
                  className="w-full px-2.5 py-2 rounded-xl bg-[#14141A] border border-[#FF5A1F]/35 flex items-center justify-between gap-2.5 text-left hover:bg-[#1A1A22] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <div
                        className={`w-9 h-9 rounded-full bg-[#101014] border flex items-center justify-center text-xs font-mono font-bold text-[#FFFFFF] ${
                          isLocalSpeaking
                            ? 'border-[#FF5A1F] ring-2 ring-[#FF5A1F]/35'
                            : 'border-[#2D2D38]'
                        }`}
                      >
                        {activeMember.badge}
                      </div>
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#14141A] ${
                          isLocalSpeaking ? 'bg-[#FF5A1F]' : 'bg-[#FFFFFF]'
                        }`}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[#FFFFFF] truncate">
                        {activeMember.name}
                      </div>
                      <div className="text-[11px] text-[#FF7847] truncate font-mono">
                        {isLocalSpeaking ? 'Speaking' : activeVoiceChannel.name}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isLocalSharing && <Monitor size={14} className="text-[#FF5A1F]" />}
                    {isDeafened ? (
                      <VolumeX size={14} className="text-red-400" />
                    ) : isLocalSpeaking ? (
                      <Mic size={14} className="text-[#FF5A1F]" />
                    ) : (
                      <MicOff size={14} className="text-[#787886]" />
                    )}
                  </div>
                </button>
              )}

              {remoteOccs.map(occ => (
                <button
                  key={`${occ.channelId}-${occ.memberId}`}
                  type="button"
                  onClick={onOpenMemberModal}
                  className="w-full px-2.5 py-2 rounded-xl bg-[#111117] border border-[#24242F] flex items-center justify-between gap-2.5 text-left hover:bg-[#181822] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <div
                        className={`w-9 h-9 rounded-full bg-[#101014] border flex items-center justify-center text-xs font-mono font-bold text-[#FFFFFF] ${
                          occ.isAudioActive ? 'border-[#FF5A1F] ring-2 ring-[#FF5A1F]/30' : 'border-[#2D2D38]'
                        }`}
                      >
                        {occ.badge}
                      </div>
                      <span className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#111117] ${
                        occ.isAudioActive ? 'bg-[#FF5A1F]' : 'bg-[#6E6E7C]'
                      }`} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[#FFFFFF] truncate">{occ.name}</div>
                      <div className="text-[11px] text-[#8A8A98] truncate font-mono">
                        {occ.isAudioActive ? 'Speaking' : activeVoiceChannel.name}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {occ.isScreenSharing && <Monitor size={14} className="text-[#FF5A1F]" />}
                    {occ.isDeafened ? (
                      <VolumeX size={14} className="text-red-400" />
                    ) : occ.isAudioActive ? (
                      <Mic size={14} className="text-[#FF5A1F]" />
                    ) : (
                      <MicOff size={14} className="text-[#787886]" />
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Active Session User */}
        <div>
          <div className="px-2 pb-2 text-[11px] font-mono font-bold uppercase tracking-wider text-[#6E6E7C]">
            Active Session — {onlineMembers.length}
          </div>
          <div className="space-y-1">
            {onlineMembers.map(member => {
              const isCurrent = member.id === activeMember.id;
              const isMemberAdmin = appwriteSync.isMemberAdminProfile(member);
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={onOpenMemberModal}
                  className="w-full px-2.5 py-2 rounded-xl flex items-center gap-3 text-left transition-colors bg-[#181820] text-[#FFFFFF]"
                  title="Open your account & profile settings"
                >
                  <div className="relative shrink-0">
                    <div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-mono font-bold border bg-[#FF5A1F] text-[#050507] border-[#FF7847]">
                      {member.badge}
                    </div>
                    <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#0A0A0E] bg-[#FF5A1F]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[13px] font-semibold truncate">{member.name}</span>
                      {isCurrent && (
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-[#FF5A1F]/15 text-[#FF7847] border border-[#FF5A1F]/30 shrink-0">
                          YOU
                        </span>
                      )}
                      {isMemberAdmin && (
                        <ShieldCheck size={12} className="text-[#FF5A1F] shrink-0" />
                      )}
                    </div>
                    <div className="text-[11px] text-[#787886] truncate">
                      {member.role}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Standby / Other Profiles */}
        {standbyMembers.length > 0 && (
          <div>
            <div className="px-2 pb-2 text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A5A66]">
              Team — {standbyMembers.length}
            </div>
            <div className="space-y-1">
              {standbyMembers.map(member => {
                const isMemberAdmin = appwriteSync.isMemberAdminProfile(member);
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={onOpenMemberModal}
                    className="w-full px-2.5 py-2 rounded-xl flex items-center gap-3 text-left text-[#787886] hover:text-[#FFFFFF] hover:bg-[#121218] transition-colors opacity-85 hover:opacity-100"
                    title={`View profile for ${member.name}`}
                  >
                    <div className="relative shrink-0">
                      <div className="w-9 h-9 rounded-full bg-[#101014] border border-[#24242D] flex items-center justify-center text-xs font-mono font-bold text-[#A1A1AA]">
                        {member.badge}
                      </div>
                      <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#3A3A46] border-2 border-[#0A0A0E]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13px] font-medium truncate">{member.name}</span>
                        {isMemberAdmin && (
                          <span className="text-[9px] font-mono font-bold px-1 py-0.2 rounded bg-[#FF5A1F]/15 text-[#FF7847] shrink-0">
                            ADMIN
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#5A5A66] truncate">{member.role}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Space Quick Footer */}
      <div className="p-3 border-t border-[#1A1A22] bg-[#08080B] flex items-center justify-between text-[11px] font-mono text-[#6E6E7C]">
        <span className="truncate">{activeSpace.name}</span>
        <button
          type="button"
          onClick={onOpenMemberModal}
          className="text-[#FF7847] hover:underline font-bold shrink-0"
        >
          Directory
        </button>
      </div>
    </aside>
  );
};
