export type AvatarPose = 'idle' | 'walk' | 'sit-study' | 'relax';

export interface CharacterProfile {
  mode: 'default-stylized' | 'vrm';
  vrmAssetPath: string | null;
  pose: AvatarPose;
}

export const DEFAULT_CHARACTER_PROFILE: CharacterProfile = {
  mode: 'default-stylized',
  vrmAssetPath: null,
  pose: 'idle',
};
