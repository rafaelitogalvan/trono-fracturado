export const RIG_NODES = {
  root: 'root',
  base: 'base',
  torso: 'torso',
  head: 'head',
  rightArm: 'rightArm',
  leftArm: 'leftArm',
  weapon: 'weapon',
  shield: 'shield',
  cape: 'cape',
} as const;

export type RigNode = (typeof RIG_NODES)[keyof typeof RIG_NODES];

export const RIG_NODE_LIST: RigNode[] = Object.values(RIG_NODES);
