import { describe, expect, it } from 'vitest';
import { followListQueryColumns, toPublicUserSummary } from './follow-helpers';

describe('followListQueryColumns', () => {
  it('maps followers list to follower edges filtered by following_id', () => {
    expect(followListQueryColumns('followers')).toEqual({
      edgeColumn: 'follower_id',
      filterColumn: 'following_id',
    });
  });

  it('maps following list to following edges filtered by follower_id', () => {
    expect(followListQueryColumns('following')).toEqual({
      edgeColumn: 'following_id',
      filterColumn: 'follower_id',
    });
  });
});

describe('toPublicUserSummary', () => {
  it('returns null when username is missing', () => {
    expect(
      toPublicUserSummary({
        id: '1',
        username: null,
        display_name: 'Ada',
        avatar_url: null,
      }),
    ).toBeNull();
  });

  it('falls back display name to username', () => {
    expect(
      toPublicUserSummary({
        id: '1',
        username: 'ada',
        display_name: '',
        avatar_url: ' https://cdn.example/a.jpg ',
      }),
    ).toEqual({
      id: '1',
      username: 'ada',
      displayName: 'ada',
      avatarUrl: 'https://cdn.example/a.jpg',
      bio: null,
    });
  });
});