// 仕様: docs/spec/profile.md#受入基準
import { describe, expect, it } from 'vitest';
import {
  clampCrop,
  cropSide,
  emptyProfile,
  iconMaxBytes,
  initialCrop,
  initialOf,
  isIcon,
  limitName,
  panCrop,
  profileName,
  sanitizeProfile
} from './profile';

const jpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';

describe('profile', () => {
  it('keeps at most 12 characters, counting surrogate pairs as one', () => {
    expect(limitName('あ'.repeat(13))).toBe('あ'.repeat(12));
    expect(limitName('😀'.repeat(13))).toBe('😀'.repeat(12));
  });

  it('trims the name and drops control characters', () => {
    expect(profileName('  と\tめ  ')).toBe('とめ');
    expect(profileName('   ')).toBe('');
    expect(initialOf('😀たろう')).toBe('😀');
    expect(initialOf('')).toBe('');
  });

  it('accepts only JPEG data URLs up to 32 KB', () => {
    expect(isIcon(jpeg)).toBe(true);
    expect(isIcon('data:image/png;base64,iVBORw0KGgo=')).toBe(false);
    expect(isIcon('data:image/jpeg;base64,iVBORw0KGgo=')).toBe(false);
    expect(isIcon('https://example.com/a.jpg')).toBe(false);
    expect(isIcon(`${jpeg.slice(0, -2)}${'A'.repeat(iconMaxBytes)}`)).toBe(
      false
    );
    expect(isIcon(null)).toBe(false);
  });

  it('repairs broken saved profiles', () => {
    expect(sanitizeProfile(undefined)).toEqual(emptyProfile);
    expect(sanitizeProfile({ name: 3, icon: 'x' })).toEqual(emptyProfile);
    expect(sanitizeProfile({ name: ' A ', icon: jpeg })).toEqual({
      name: 'A',
      icon: jpeg
    });
  });

  const image = { width: 4000, height: 3000 };

  it('starts with the largest centered square', () => {
    expect(initialCrop(image)).toEqual({ zoom: 1, cx: 2000, cy: 1500 });
    expect(cropSide(image, 1)).toBe(3000);
    expect(cropSide(image, 4)).toBe(750);
  });

  it('never leaves an empty area in the frame', () => {
    expect(clampCrop(image, { zoom: 0.5, cx: 0, cy: 9999 })).toEqual({
      zoom: 1,
      cx: 1500,
      cy: 1500
    });
    expect(clampCrop(image, { zoom: 9, cx: 9999, cy: 0 })).toEqual({
      zoom: 4,
      cx: 3625,
      cy: 375
    });
  });

  it('moves the photo with the finger', () => {
    // 枠 300px に 3000px が入るので、指 10px は画像の 100px。右へ動かすと、切り抜く中心は左へ動く。
    expect(panCrop(image, initialCrop(image), 300, 10, 0)).toEqual({
      zoom: 1,
      cx: 1900,
      cy: 1500
    });
  });
});
