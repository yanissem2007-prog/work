import { describe, expect, it } from 'vitest';
import { can } from './communityPermissions';

describe('community permissions', () => {
  it('denies everything without a role', () => {
    expect(can(undefined, 'message.send')).toBe(false);
  });

  it('lets members only send messages', () => {
    expect(can('member', 'message.send')).toBe(true);
    expect(can('member', 'message.pin')).toBe(false);
  });

  it('lets moderators moderate but not kick', () => {
    expect(can('moderator', 'message.delete-any')).toBe(true);
    expect(can('moderator', 'member.kick')).toBe(false);
  });

  it('reserves role changes for the owner', () => {
    expect(can('admin', 'member.role')).toBe(false);
    expect(can('owner', 'member.role')).toBe(true);
  });
});
