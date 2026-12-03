import { AppwriteAuthUser } from './appwriteSync';
import { Member } from '../types';

const CORE_HANDLES: { memberId: string; firstToken: string }[] = [
  { memberId: 'user_vicky', firstToken: 'vicky' },
  { memberId: 'user_arnav', firstToken: 'arnav' },
  { memberId: 'user_lakshay', firstToken: 'lakshay' },
  { memberId: 'user_shiwant', firstToken: 'shiwant' }
];

const RESERVED_CORE_IDS = new Set(CORE_HANDLES.map(c => c.memberId));

export function isReservedCoreHandle(identifier: string): boolean {
  const clean = identifier.trim().toLowerCase().split('@')[0]?.replace(/\s+/g, '') || '';
  return CORE_HANDLES.some(c => c.firstToken === clean);
}

export function computeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  if (parts.length === 1 && parts[0].length >= 2) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0]?.[0] || 'WC').toUpperCase();
}

/**
 * Deterministically maps an authenticated Appwrite user to their workspace Member profile
 * so teammates signing in on separate devices never collide onto Vicky's default seat.
 */
export function resolveMemberForAuthUser(
  members: Member[],
  user: AppwriteAuthUser
): { member: Member; created: boolean; updatedEmailMemberId?: string } {
  const lowerName = (user.name || '').trim().toLowerCase();
  const lowerEmail = (user.email || '').trim().toLowerCase();
  const appwriteMemberId = `user_${user.id}`;
  const emailHandle = lowerEmail.split('@')[0]?.replace(/[^a-z0-9]/g, '') || '';

  const byId = members.find(m => m.id === user.id || m.id === appwriteMemberId);
  if (byId) return { member: byId, created: false };

  if (lowerEmail) {
    const byEmail = members.find(m => m.email?.trim().toLowerCase() === lowerEmail);
    if (byEmail) return { member: byEmail, created: false };
  }

  const isInternalDomain = !lowerEmail || lowerEmail.endsWith('@whitecollars.os');

  if (lowerName && lowerName !== 'whitespace user' && lowerName !== 'whitespace member') {
    const byName = members.find(
      m =>
        m.name.trim().toLowerCase() === lowerName &&
        !RESERVED_CORE_IDS.has(m.id) &&
        !m.isAdmin &&
        (!lowerEmail || !m.email || m.email.trim().toLowerCase() === lowerEmail)
    );
    if (byName) {
      return {
        member: lowerEmail && !byName.email ? { ...byName, email: lowerEmail } : byName,
        created: false,
        updatedEmailMemberId: lowerEmail && byName.email?.toLowerCase() !== lowerEmail ? byName.id : undefined
      };
    }
  }

  for (const core of CORE_HANDLES) {
    const matchesCoreHandle =
      isInternalDomain &&
      (emailHandle === core.firstToken ||
        emailHandle.startsWith(`${core.firstToken}_`) ||
        emailHandle.startsWith(`${core.firstToken}.`) ||
        (emailHandle.startsWith(core.firstToken) && /^\d+$/.test(emailHandle.slice(core.firstToken.length))));
    if (matchesCoreHandle) {
      const coreMember = members.find(m => m.id === core.memberId);
      if (coreMember) {
        return {
          member: {
            ...coreMember,
            email: lowerEmail || coreMember.email
          },
          created: false,
          updatedEmailMemberId: lowerEmail ? coreMember.id : undefined
        };
      }
    }
  }

  const displayName =
    (user.name && user.name !== 'WhiteSpace User' ? user.name.trim() : '') ||
    (lowerEmail ? lowerEmail.split('@')[0] : '') ||
    'WhiteSpace Member';

  const newMember: Member = {
    id: appwriteMemberId,
    name: displayName,
    badge: computeInitials(displayName),
    role: user.isAdmin ? 'ADMIN // ARCHITECT & SYSTEMS LEAD' : 'CORE // MEMBER',
    hardware: '',
    instructions: '',
    email: lowerEmail || undefined,
    isAdmin: user.isAdmin,
    isCustom: true
  };
  return { member: newMember, created: true };
}
